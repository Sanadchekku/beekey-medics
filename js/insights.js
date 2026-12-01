// Admin console → Overview tab: donut charts, a daily column chart, partner bars and the live network map.
// Plain HTML/SVG, no chart library. Colours: validated 3-slot palette (--v1 blue, --v2 orange, --v3 aqua).
import { TESTS, NETWORK_KINDS, byId } from './data.js';
import { BRANCHES } from './hex.js';
import { esc, inr, S, ROLES } from './app.js';

const pct = (v, t) => (t ? Math.round((v / t) * 100) : 0);
const live = (x) => x.status !== 'cancelled';
const amountOf = { order: (o) => o.payment?.amount ?? o.total ?? 0, consult: (a) => a.payment?.amount ?? a.fee ?? 0, lab: (b) => b.payment?.amount ?? b.price ?? 0 };

/** Donut chart: segments [{ label, value, display }] in fixed slot order. */
function donut(title, segs, centre, sub) {
  const total = segs.reduce((t, s) => t + s.value, 0);
  const R = 52, C = 2 * Math.PI * R, GAP = total && segs.filter((s) => s.value).length > 1 ? 2 : 0;
  let off = 0;
  const arcs = total ? segs.map((s, i) => {
    const len = (s.value / total) * C;
    const arc = s.value ? `<circle class="vz-arc" cx="70" cy="70" r="${R}" stroke="var(--v${i + 1})" stroke-dasharray="${Math.max(len - GAP, 0.01)} ${C}" stroke-dashoffset="${-off}" data-tip="${esc(s.label)}: ${esc(s.display)} (${pct(s.value, total)}%)" />` : '';
    off += len; return arc;
  }).join('') : '';
  return `<figure class="card vz-card">
    <figcaption><b>${title}</b><small>${sub}</small></figcaption>
    <div class="vz-donut-wrap">
      <svg class="vz-donut" viewBox="0 0 140 140" role="img" aria-label="${esc(title)}"><circle class="vz-track" cx="70" cy="70" r="${R}" />${arcs}
        <text x="70" y="68" class="vz-c1">${total ? esc(centre) : '—'}</text><text x="70" y="86" class="vz-c2">${total ? 'total' : 'no data yet'}</text></svg>
      <ul class="vz-legend">${segs.map((s, i) => `<li><i style="background:var(--v${i + 1})"></i><span>${esc(s.label)}</span><b>${esc(s.display)}</b><small>${pct(s.value, total)}%</small></li>`).join('')}</ul>
    </div>
    ${table(['Category', 'Amount', 'Share'], segs.map((s) => [s.label, s.display, `${pct(s.value, total)}%`]))}
  </figure>`;
}

const table = (head, rows) => `<details class="vz-table"><summary>Show as table</summary><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;

/** Last 14 days of orders + bookings, one column per day. */
function daily() {
  const st = S(), days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ key: d.toLocaleDateString('en-CA'), d, o: 0, c: 0, l: 0 }); }
  const at = (iso) => days.find((x) => x.key === new Date(iso).toLocaleDateString('en-CA'));
  st.orders.forEach((o) => { const x = o.createdAt && at(o.createdAt); if (x) x.o++; });
  st.appointments.forEach((a) => { const x = a.createdAt && at(a.createdAt); if (x) x.c++; });
  st.labBookings.forEach((b) => { const x = b.createdAt && at(b.createdAt); if (x) x.l++; });
  days.forEach((x) => (x.n = x.o + x.c + x.l));
  const max = Math.max(...days.map((x) => x.n), 1), top = max * 1.15;
  const sum = days.reduce((t, x) => t + x.n, 0);
  const lab = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `<figure class="card vz-card vz-wide">
    <figcaption><b>Orders & bookings per day</b><small>Last 14 days · ${sum} in total</small></figcaption>
    <div class="vz-cols">
      <div class="vz-plot">${days.map((x, i) => `<div class="vz-col" data-tip="${lab(x.d)}: ${x.n} total · ${x.o} medicine · ${x.c} consult · ${x.l} lab"><i style="height:${(x.n / top) * 100}%"></i>${x.n && x.n === max ? `<em style="bottom:${(x.n / top) * 100}%">${x.n}</em>` : ''}<span>${i % 2 === 0 || i === 13 ? (i === 13 ? 'Today' : x.d.getDate()) : ''}</span></div>`).join('')}</div>
    </div>
    ${table(['Day', 'Total', 'Medicine', 'Consult', 'Lab'], days.map((x) => [lab(x.d), x.n, x.o, x.c, x.l]))}
  </figure>`;
}

/** Horizontal bars: verified partners by type. */
function partnerBars() {
  const net = S().network;
  const rows = Object.keys(NETWORK_KINDS).map((k) => ({ k, n: (net[k] || []).filter((p) => p.status === 'verified').length }));
  const max = Math.max(...rows.map((r) => r.n), 1);
  return `<figure class="card vz-card">
    <figcaption><b>Verified partners</b><small>By type</small></figcaption>
    <div class="vz-bars">${rows.map((r) => `<div class="vz-bar" data-tip="${esc(ROLES[r.k].title)}: ${r.n} verified"><span>${ROLES[r.k].icon} ${{ doctor: 'Doctors', lab: 'Labs', shop: 'Pharmacies', delivery: 'Riders' }[r.k]}</span><div><i style="width:${(r.n / max) * 100}%"></i></div><b>${r.n}</b></div>`).join('')}</div>
    ${table(['Type', 'Verified'], rows.map((r) => [ROLES[r.k].title, r.n]))}
  </figure>`;
}

export function adminOverview() {
  const st = S();
  const O = st.orders.filter(live), A = st.appointments.filter(live), L = st.labBookings.filter(live);
  const sumOf = (list, f) => list.reduce((t, x) => t + (+f(x) || 0), 0);
  const rev = [
    { label: 'Medicines', value: sumOf(O, amountOf.order) },
    { label: 'Consultations', value: sumOf(A, amountOf.consult) },
    { label: 'Lab tests', value: sumOf(L, amountOf.lab) },
  ].map((s) => ({ ...s, display: inr(s.value) }));
  const pays = { upi: 0, card: 0, cod: 0 };
  const add = (rec, amt) => { const m = !rec.payment || rec.payment.method === 'cod' ? 'cod' : rec.payment.method === 'card' ? 'card' : 'upi'; pays[m] += +amt || 0; };
  O.forEach((o) => add(o, amountOf.order(o))); A.forEach((a) => add(a, amountOf.consult(a))); L.forEach((b) => add(b, amountOf.lab(b)));
  const how = [{ label: 'UPI', value: pays.upi }, { label: 'Card', value: pays.card }, { label: 'Cash', value: pays.cod }].map((s) => ({ ...s, display: inr(s.value) }));
  const all = [...st.orders, ...st.appointments, ...st.labBookings];
  const doneSet = new Set(['delivered', 'completed', 'report']);
  const status = [
    { label: 'In progress', value: all.filter((x) => x.status !== 'cancelled' && !doneSet.has(x.status)).length },
    { label: 'Completed', value: all.filter((x) => doneSet.has(x.status)).length },
    { label: 'Cancelled', value: all.filter((x) => x.status === 'cancelled').length },
  ].map((s) => ({ ...s, display: String(s.value) }));
  const total = rev.reduce((t, s) => t + s.value, 0);
  const topTests = Object.entries(L.reduce((m, b) => ((m[b.testId] = (m[b.testId] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return `<div class="vz-grid">
    ${donut('Revenue by service', rev, inr(total), 'Orders and bookings that were not cancelled')}
    ${donut('How customers pay', how, inr(total), 'Share of money by payment method')}
    ${donut('Order & booking status', status, String(status.reduce((t, x) => t + x.value, 0)), 'Medicines, consultations and lab tests')}
    ${daily()}
    ${partnerBars()}
    <figure class="card vz-card vz-map">
      <figcaption><b>Live network map</b><small>${esc(BRANCHES[0].name)} branch · pharmacies, labs and riders</small></figcaption>
      <div class="live-map" data-livemap="fleet:${BRANCHES[0].id}"></div>
      <div class="map-legend"><span><i class="lg-shop"></i>Pharmacies</span><span><i class="lg-lab"></i>Labs</span><span><i class="lg-rider"></i>Riders</span><span><i class="lg-drop"></i>Active trip</span></div>
      <button class="btn btn-sm btn-ghost" data-act="admin-tab" data-id="map">All branches →</button>
    </figure>
    ${topTests.length ? `<figure class="card vz-card"><figcaption><b>Most booked lab tests</b><small>Not cancelled</small></figcaption>
      <ol class="vz-top">${topTests.map(([id, n]) => `<li><span>${esc(byId(TESTS, id)?.name || id)}</span><b>${n}</b></li>`).join('')}</ol></figure>` : ''}
  </div>`;
}

/* Hover tooltip for any [data-tip] mark inside a chart. */
let tip;
const showTip = (e) => {
  const el = e.target.closest?.('.vz-card [data-tip]');
  if (!el) { if (tip) tip.hidden = true; return; }
  tip ||= Object.assign(document.body.appendChild(document.createElement('div')), { className: 'vz-tip', role: 'tooltip' });
  tip.textContent = el.dataset.tip; tip.hidden = false;
  const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), y = e.clientY - tip.offsetHeight - 12;
  tip.style.left = `${Math.max(8, x)}px`; tip.style.top = `${y < 8 ? e.clientY + 18 : y}px`;
};
document.addEventListener('pointermove', showTip);
document.addEventListener('pointerdown', showTip);
document.addEventListener('scroll', () => tip && (tip.hidden = true), true);
