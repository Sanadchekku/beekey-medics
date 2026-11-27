// Partner earnings & payouts.
// Every completed job earns the partner money; Beekey keeps a platform commission (CONFIG.commission).
//   Pharmacy  – medicine sales of delivered orders (minus refunded returns) − commission
//   Doctor    – fees of completed consultations − commission
//   Lab       – price of tests with reports delivered − commission
//   Rider     – a fixed amount per delivery + per km (CONFIG.riderPay)
// Admins record payouts (Admin → Payouts); the partner sees earned, paid and balance due.

import { CONFIG } from './config.js';
import { store, uid, now } from './store.js';
import { NETWORK_KINDS, TESTS, byId } from './data.js';
import { esc, inr, S, toast, render, ROLES } from './app.js';

const DAY = 864e5;
const day = (iso) => (iso || '').slice(0, 10);

/** All earning lines for one partner, newest first. */
export function ledger(role, id) {
  const st = S(), rate = CONFIG.commission[role] || 0, rows = [];
  if (role === 'shop') {
    for (const o of st.orders) {
      if (o.shopId !== id || o.status !== 'delivered') continue;
      const sales = o.total - (o.fee || 0) - (o.ret?.status === 'refunded' ? o.ret.amount : 0);
      rows.push({ ref: o.id, at: o.timeline.at(-1).at, label: `Order #${o.id.slice(-6)} · ${o.items.length + o.custom.length} item(s)${o.ret?.status === 'refunded' ? ' · refund deducted' : ''}`, gross: sales });
    }
  } else if (role === 'doctor') {
    for (const a of st.appointments) if (a.doctorId === id && a.status === 'completed') rows.push({ ref: a.id, at: a.prescription?.at || `${a.date}T${a.slot}`, label: `Consultation · ${a.patient.name}`, gross: a.fee });
  } else if (role === 'lab') {
    for (const b of st.labBookings) if (b.labId === id && b.status === 'report') rows.push({ ref: b.id, at: `${b.date}T${b.slot}`, label: `${byId(TESTS, b.testId)?.name || 'Test'} · ${b.patient.name}`, gross: b.price });
  } else if (role === 'delivery') {
    for (const o of st.orders) {
      if (o.riderId !== id || o.status !== 'delivered') continue;
      const pay = Math.round(CONFIG.riderPay.base + CONFIG.riderPay.perKm * (o.distanceKm || 0));
      rows.push({ ref: o.id, at: o.timeline.at(-1).at, label: `Delivery #${o.id.slice(-6)} · ${(o.distanceKm || 0).toFixed(1)} km`, gross: pay, fixed: true });
    }
  }
  for (const r of rows) { r.fee = r.fixed ? 0 : Math.round(r.gross * rate); r.net = r.gross - r.fee; }
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}

export function summary(role, id) {
  const rows = ledger(role, id), t = Date.now();
  const sum = (list) => list.reduce((s, r) => s + r.net, 0);
  const payouts = (S().payouts || []).filter((p) => p.partnerId === id).sort((a, b) => b.at.localeCompare(a.at));
  const earned = sum(rows), paid = payouts.reduce((s, p) => s + p.amount, 0);
  return {
    rows, payouts, earned, paid, balance: earned - paid,
    today: sum(rows.filter((r) => day(r.at) === new Date().toLocaleDateString('en-CA'))),
    week: sum(rows.filter((r) => t - Date.parse(r.at) < 7 * DAY)),
    month: sum(rows.filter((r) => t - Date.parse(r.at) < 30 * DAY)),
  };
}

/** "Earnings" section on each partner dashboard. */
export function earningsSection(role, me) {
  const s = summary(role, me.id), rate = CONFIG.commission[role];
  return `<h2 id="earnings">💰 Earnings</h2>
    <div class="earn-grid">
      <div class="earn-tile"><small>This week</small><b>${inr(s.week)}</b></div>
      <div class="earn-tile"><small>This month</small><b>${inr(s.month)}</b></div>
      <div class="earn-tile"><small>Paid out</small><b>${inr(s.paid)}</b></div>
      <div class="earn-tile due"><small>Balance due</small><b>${inr(s.balance)}</b></div>
    </div>
    <p class="muted small">${role === 'delivery' ? `You earn ${inr(CONFIG.riderPay.base)} per delivery + ${inr(CONFIG.riderPay.perKm)} per km.` : `Beekey's platform fee is ${Math.round(rate * 100)}% — the rest is yours.`} Payouts are settled every week to your registered bank account / UPI.</p>
    <div class="card earn-table">${s.rows.length ? `<table><thead><tr><th>Date</th><th>Details</th>${role === 'delivery' ? '' : '<th>Amount</th><th>Fee</th>'}<th>You earn</th></tr></thead><tbody>
      ${s.rows.slice(0, 15).map((r) => `<tr><td>${new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td><td>${esc(r.label)}</td>${role === 'delivery' ? '' : `<td>${inr(r.gross)}</td><td class="muted">− ${inr(r.fee)}</td>`}<td><b>${inr(r.net)}</b></td></tr>`).join('')}</tbody></table>` : '<p class="muted center">Completed jobs and what you earn from them appear here.</p>'}
      ${s.payouts.length ? `<div class="payout-list"><b>Payouts</b>${s.payouts.map((p) => `<div class="sum-row"><span>✅ ${new Date(p.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}${p.ref ? ` · Ref ${esc(p.ref)}` : ''}</span><span>${inr(p.amount)}</span></div>`).join('')}</div>` : ''}
    </div>`;
}

/* ───────── admin: payouts ───────── */
export function adminPayouts() {
  const rows = [];
  for (const [role, list] of Object.entries(NETWORK_KINDS)) for (const p of list) { const s = summary(role, p.id); if (s.earned > 0) rows.push({ role, p, s }); }
  rows.sort((a, b) => b.s.balance - a.s.balance);
  const due = rows.reduce((t, r) => t + r.s.balance, 0);
  return `<p class="muted small">Amounts due to partners after Beekey's commission (pharmacy ${Math.round(CONFIG.commission.shop * 100)}%, doctor ${Math.round(CONFIG.commission.doctor * 100)}%, lab ${Math.round(CONFIG.commission.lab * 100)}%; riders ${inr(CONFIG.riderPay.base)} + ${inr(CONFIG.riderPay.perKm)}/km). Total due: <b>${inr(due)}</b>.</p>
    <div class="row-list">${rows.length ? rows.map(({ role, p, s }) => `
      <div class="row-card card"><div class="rc-main"><span class="admin-ic">${ROLES[role].icon}</span><div><b>${esc(p.name)}</b><p class="muted small">${ROLES[role].title} · earned ${inr(s.earned)} · paid ${inr(s.paid)}</p></div></div>
        <div class="rc-actions"><span class="price">${inr(s.balance)}</span>${s.balance > 0 ? `<button class="btn btn-sm btn-primary" data-act="payout" data-id="${role}:${p.id}">Mark paid</button>` : '<span class="status s-completed">Settled</span>'}</div></div>`).join('') : '<p class="muted center">No partner earnings yet — they appear when orders are delivered, consultations completed and reports sent.</p>'}</div>`;
}
export const payoutsDue = () => Object.entries(NETWORK_KINDS).reduce((n, [role, list]) => n + list.filter((p) => summary(role, p.id).balance > 0).length, 0);

export const earningsActions = {
  payout: ({ id }) => {
    const [role, pid] = id.split(':');
    const s = summary(role, pid), p = byId(NETWORK_KINDS[role], pid);
    const ref = prompt(`Pay ${inr(s.balance)} to ${p.name}.\nUPI / bank transaction reference:`, '');
    if (ref === null) return;
    store.set(({ payouts }) => ({ payouts: [...(payouts || []), { id: uid('PO'), partnerId: pid, role, amount: s.balance, ref: ref.trim(), at: now() }] }));
    toast(`${inr(s.balance)} payout recorded for ${p.name}`); render();
  },
};
