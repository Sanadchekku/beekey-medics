// Partner management:
// • Admin edits any partner (details, photo, login mobile) and can open a partner's dashboard
//   to manage it on their behalf.
// • Partners log in with their registered mobile number + OTP.
// • Doctors set their online availability (working days, time slots, leave days).
// • Labs set which tests they offer, their prices and home collection.

import { CONFIG } from './config.js';
import { store } from './store.js';
import { NETWORK_KINDS, TESTS, TIME_SLOTS, syncNetwork, byId } from './data.js';
import { BRANCHES } from './hex.js';
import { esc, inr, S, openModal, closeModal, toast, render, ROLES } from './app.js';
import { fieldsHTML, formData } from './admin.js';
import { imageField, pickedImage } from './media.js';

const digits = (p) => String(p || '').replace(/\D/g, '').slice(-10);
function updatePartner(kind, id, fn) {
  const net = structuredClone(S().network);
  fn(net[kind].find((p) => p.id === id));
  store.set({ network: net });
  syncNetwork(net);
}

/** Partner photo, or the fallback icon/illustration. */
export const partnerPic = (p, fallback, cls = 'pp-photo') => (p?.photo ? `<img class="${cls}" src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy" />` : fallback);

/* ───────── admin: edit a partner ───────── */
function editModal(kind, p) {
  const r = ROLES[kind];
  const values = { ...p, phone: digits(p.phone), langs: (p.langs || []).join(', '), city: p.city || 'kochi' };
  openModal(`
    <div class="modal-hero"><span class="role-icon">${r.icon}</span><div><h2>Edit ${esc(p.name)}</h2><p class="muted">${r.title} · changes go live on every phone</p></div></div>
    <form class="modal-body" data-form="admin-edit" data-kind="${kind}" data-id="${esc(p.id)}">
      ${imageField('photo', p.photo || '', kind === 'doctor' ? 'Profile photo' : kind === 'delivery' ? 'Photo' : `${r.title} photo`, 'Shown to customers on listings and orders')}
      ${fieldsHTML(kind, values)}
      <p class="muted small">🔐 The <b>mobile number</b> is the partner's login — they sign in with it and an OTP.</p>
      <button class="btn btn-primary btn-block">Save changes</button>
    </form>`, 'modal-login');
}

export function handleManageSubmit(form) {
  if (form.dataset.form === 'admin-edit') {
    const kind = form.dataset.kind, id = form.dataset.id, d = formData(form);
    const p0 = byId(NETWORK_KINDS[kind], id) || S().network[kind].find((x) => x.id === id);
    if (d.phone && digits(d.phone).length !== 10) { toast('Enter a 10-digit mobile number', 'warn'); return true; }
    const clash = Object.values(S().network).flat().find((x) => x.id !== id && x.status !== 'removed' && digits(x.phone) && digits(x.phone) === digits(d.phone));
    if (clash) { toast(`That number is already the login of ${clash.name}`, 'warn'); return true; }
    updatePartner(kind, id, (p) => {
      p.photo = pickedImage(d, 'photo', p0?.photo);
      p.phone = kind === 'delivery' ? `+91 ${digits(d.phone)}` : digits(d.phone);
      for (const k of ['name', 'qual', 'area', 'reg', 'vehicle', 'spec', 'gender']) if (d[k] !== undefined) p[k] = String(d[k]).trim();
      if (kind === 'doctor') { p.exp = +d.exp || 0; p.fee = +d.fee || p.fee; p.langs = String(d.langs || '').split(',').map((s) => s.trim()).filter(Boolean); if (!/^dr\.?\s/i.test(p.name)) p.name = `Dr. ${p.name}`; }
      if (kind === 'lab') { p.nabl = !!d.nabl; p.home = !!d.home; }
      if (d.city && d.city !== (p.city || 'kochi')) { // moved to another branch: place near that branch
        const b = BRANCHES.find((x) => x.id === d.city); if (b) Object.assign(p, { city: b.id, x: +(b.x + (Math.random() - 0.5) * 4).toFixed(3), y: +(b.y + (Math.random() - 0.5) * 4).toFixed(3) });
      }
    });
    closeModal(); toast('Partner updated'); render();
    return true;
  }
  if (form.dataset.form === 'avail') {
    const id = form.dataset.id, f = new FormData(form);
    const days = f.getAll('day').map(Number), slots = f.getAll('slot');
    if (!slots.length || !days.length) { toast('Pick at least one day and one time slot', 'warn'); return true; }
    updatePartner('doctor', id, (p) => { p.avail = { ...(p.avail || {}), days, slots, online: true }; });
    toast('Availability saved — patients can now book these slots'); render();
    return true;
  }
  if (form.dataset.form === 'lab-prices') {
    const id = form.dataset.id, f = new FormData(form), prices = {};
    for (const t of TESTS) if (f.get(`on-${t.id}`) && +f.get(`price-${t.id}`) > 0) prices[t.id] = Math.round(+f.get(`price-${t.id}`));
    if (!Object.keys(prices).length) { toast('Offer at least one test', 'warn'); return true; }
    updatePartner('lab', id, (p) => { p.prices = prices; p.home = !!f.get('home'); });
    toast('Prices saved — customers see them now'); render();
    return true;
  }
  return false;
}

/* ───────── partner login (registered mobile + OTP) ───────── */
export function partnerLoginModal(role) {
  const r = ROLES[role];
  const demo = CONFIG.demoTools ? r.list.filter((x) => x.phone) : [];
  openModal(`
    <div class="modal-hero"><span class="role-icon">${r.icon}</span><div><h2>${r.title} login</h2><p class="muted">Use the mobile number registered with Beekey</p></div></div>
    <div class="modal-body">
      <label class="field"><span>Registered mobile number</span><input id="pl-phone" inputmode="numeric" maxlength="10" placeholder="10-digit mobile" autocomplete="tel-national" /></label>
      ${demo.length ? `<label class="field"><span class="muted small">Demo: pick a sample account</span><select id="pl-demo"><option value="">— choose —</option>${demo.map((x) => `<option value="${digits(x.phone)}">${esc(x.name)}${x.area ? ' — ' + esc(x.area) : ''}</option>`).join('')}</select></label>` : ''}
      <label class="field"><span>OTP</span><input id="pl-otp" inputmode="numeric" maxlength="4" placeholder="${CONFIG.demoTools ? 'Demo: 1234' : '4-digit code'}" /></label>
      <button class="btn btn-primary btn-block" data-act="partner-login-go" data-id="${role}">Login to dashboard</button>
      <p class="partner-hint">Not a partner yet? <button class="link" data-act="partner-apply" data-id="${role}">Apply to join →</button></p>
    </div>`, 'modal-login');
}
document.addEventListener('change', (e) => { if (e.target.id === 'pl-demo') document.getElementById('pl-phone').value = e.target.value; });

/* ───────── doctor availability ───────── */
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DEFAULT = { days: [1, 2, 3, 4, 5, 6], slots: TIME_SLOTS };
export const availOf = (d) => ({ ...DEFAULT, off: [], ...(d.avail || {}) });
/** Is the doctor taking consultations at this date/slot? */
export function availableAt(d, date, slot) {
  const a = availOf(d);
  if (a.online === false || a.off.includes(date)) return false;
  return a.days.includes(new Date(date + 'T00:00').getDay()) && a.slots.includes(slot);
}
const PRESETS = { morning: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00'], afternoon: ['14:00', '14:30', '15:00', '15:30', '16:00'], evening: ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30'] };

export function availabilitySection(me) {
  const a = availOf(me);
  return `<h2 id="availability">🗓 My availability</h2>
    <div class="card avail-card">
      <div class="avail-top"><div><b>${a.online === false ? '🔴 Not taking bookings' : '🟢 Taking online consultations'}</b><p class="muted small">Patients can book only the days and times you choose below.</p></div>
        <button class="btn btn-sm ${a.online === false ? 'btn-primary' : 'btn-ghost'}" data-act="avail-online" data-id="${me.id}">${a.online === false ? 'Start taking bookings' : 'Pause all bookings'}</button></div>
      <form data-form="avail" data-id="${me.id}">
        <h4>Working days</h4>
        <div class="chip-checks">${[1, 2, 3, 4, 5, 6, 0].map((n) => `<label class="cc"><input type="checkbox" name="day" value="${n}" ${a.days.includes(n) ? 'checked' : ''} /><span>${DAY[n]}</span></label>`).join('')}</div>
        <h4>Online time slots <span class="preset-btns">${Object.keys(PRESETS).map((k) => `<button type="button" class="link" data-act="avail-preset" data-id="${k}">+ ${k}</button>`).join(' ')} <button type="button" class="link danger" data-act="avail-preset" data-id="clear">clear</button></span></h4>
        <div class="chip-checks slots">${TIME_SLOTS.map((t) => `<label class="cc"><input type="checkbox" name="slot" value="${t}" ${a.slots.includes(t) ? 'checked' : ''} /><span>${t}</span></label>`).join('')}</div>
        <button class="btn btn-primary">Save availability</button>
      </form>
      <h4>Leave / days off</h4>
      <div class="leave-row"><input type="date" id="leave-date" min="${new Date().toLocaleDateString('en-CA')}" /><button class="btn btn-sm btn-ghost" data-act="avail-leave" data-id="${me.id}">Add day off</button></div>
      <div class="chips">${a.off.filter((d) => d >= new Date().toLocaleDateString('en-CA')).sort().map((d) => `<span class="chip">🌴 ${new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} <button class="link danger" data-act="avail-unleave" data-id="${me.id}:${d}" aria-label="Remove">✕</button></span>`).join('') || '<span class="muted small">No days off planned</span>'}</div>
    </div>`;
}

/* ───────── lab prices ───────── */
export function labPricesSection(me) {
  return `<h2 id="prices">🧾 Tests & prices</h2>
    <form class="card price-editor" data-form="lab-prices" data-id="${me.id}">
      <label class="check"><input type="checkbox" name="home" ${me.home ? 'checked' : ''} /> <span>We offer <b>home sample collection</b></span></label>
      <table><thead><tr><th>Offer</th><th>Test</th><th>Your price (₹)</th><th>Lowest in network</th></tr></thead><tbody>
      ${TESTS.map((t) => {
        const others = NETWORK_KINDS.lab.filter((l) => l.id !== me.id).map((l) => l.prices?.[t.id]).filter(Boolean);
        const mine = me.prices?.[t.id];
        return `<tr><td><input type="checkbox" name="on-${t.id}" ${mine ? 'checked' : ''} aria-label="Offer ${esc(t.name)}" /></td><td>${esc(t.name)}</td>
          <td><input type="number" name="price-${t.id}" min="1" step="1" value="${mine || ''}" placeholder="—" /></td>
          <td class="muted small">${others.length ? inr(Math.min(...others)) : '—'}${mine && (!others.length || mine <= Math.min(...others)) ? ' <span class="best">You are lowest</span>' : ''}</td></tr>`;
      }).join('')}</tbody></table>
      <button class="btn btn-primary">Save prices</button>
    </form>`;
}

export const manageActions = {
  'admin-edit': ({ id }) => { const [kind, pid] = id.split(':'); editModal(kind, S().network[kind].find((p) => p.id === pid)); },
  'admin-open': ({ id }) => {
    const [kind, pid] = id.split(':');
    store.set({ partner: { role: kind, id: pid } });
    location.hash = `#/partner/${kind}`;
    toast(`Managing as ${byId(NETWORK_KINDS[kind], pid)?.name} — “Back to admin” returns you`);
  },
  'partner-logout-admin': () => { store.set({ partner: null }); },
  'partner-login-go': ({ id: role }) => {
    const phone = digits(document.getElementById('pl-phone').value), otp = document.getElementById('pl-otp').value.trim();
    if (phone.length !== 10) return toast('Enter your 10-digit registered mobile number', 'warn');
    const p = S().network[role].find((x) => digits(x.phone) === phone && x.status !== 'removed');
    if (!p) return toast('This number is not registered as a Beekey partner — apply to join or contact Beekey', 'warn');
    if (otp !== '1234') return toast(CONFIG.demoTools ? 'Incorrect OTP — the demo code is 1234' : 'Incorrect OTP', 'warn');
    store.set({ partner: { role, id: p.id } });
    closeModal();
    location.hash = `#/partner/${role}`;
  },
  'avail-preset': ({ id }) => {
    const boxes = [...document.querySelectorAll('form[data-form=avail] input[name=slot]')];
    boxes.forEach((b) => { if (id === 'clear') b.checked = false; else if (PRESETS[id].includes(b.value)) b.checked = true; });
  },
  'avail-online': ({ id }) => { updatePartner('doctor', id, (p) => { const a = availOf(p); p.avail = { ...a, online: a.online === false }; }); render(); },
  'avail-leave': ({ id }) => {
    const d = document.getElementById('leave-date').value;
    if (!d) return toast('Pick a date first', 'warn');
    updatePartner('doctor', id, (p) => { const a = availOf(p); p.avail = { ...a, off: [...new Set([...a.off, d])] }; });
    toast('Day off added — no bookings that day'); render();
  },
  'avail-unleave': ({ id }) => { const [pid, d] = id.split(':'); updatePartner('doctor', pid, (p) => { const a = availOf(p); p.avail = { ...a, off: a.off.filter((x) => x !== d) }; }); render(); },
};
