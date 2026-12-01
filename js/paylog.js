// Admin console → Payments tab: every payment across medicine orders, consultations and lab tests.
// Shows online collections, cash on delivery, refunds, and the refunds still to be issued in Razorpay.
import { TESTS, NETWORK_KINDS, byId } from './data.js';
import { store, now } from './store.js';
import { CONFIG } from './config.js';
import { esc, inr, S, toast, render, fmtTime } from './app.js';
import { payMode, payLabel } from './pay.js';

const state = { filter: 'all', q: '' };
const KIND = { order: ['💊', 'Medicine order', 'orders'], consult: ['🩺', 'Consultation', 'appointments'], lab: ['🧪', 'Lab test', 'labBookings'] };

/** One row per order / consult / lab booking, with its payment (older records without one count as cash). */
function entries() {
  const st = S(), out = [];
  for (const o of st.orders) out.push({ kind: 'order', rec: o, who: o.customer?.name, what: `${o.items?.length || 0} item${o.items?.length === 1 ? '' : 's'}`, amount: o.payment?.amount ?? o.total, cancelled: o.status === 'cancelled', done: o.status === 'delivered' });
  for (const a of st.appointments) out.push({ kind: 'consult', rec: a, who: a.patient?.name, what: byId(NETWORK_KINDS.doctor, a.doctorId)?.name || 'Doctor', amount: a.payment?.amount ?? a.fee, cancelled: a.status === 'cancelled', done: a.status === 'completed' });
  for (const b of st.labBookings) out.push({ kind: 'lab', rec: b, who: b.patient?.name, what: byId(TESTS, b.testId)?.name || 'Lab test', amount: b.payment?.amount ?? b.price, cancelled: b.status === 'cancelled', done: b.status === 'report' });
  for (const e of out) {
    const p = e.rec.payment;
    e.type = !p || p.method === 'cod' ? 'cod' : p.status === 'refunded' ? 'refunded' : 'online';
    e.toRefund = e.type === 'refunded' && p.provider === 'razorpay' && !p.refundIssued;
    e.at = p?.at || e.rec.createdAt;
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export const refundsToIssue = () => entries().filter((e) => e.toRefund).length;

const sum = (list) => list.reduce((t, e) => t + (+e.amount || 0), 0);
const when = (iso) => (iso ? `${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${fmtTime(iso)}` : '—');

function row(e) {
  const [icon, label] = KIND[e.kind], p = e.rec.payment;
  const pill = e.type === 'online' ? '<span class="status s-completed">Paid online</span>'
    : e.type === 'refunded' ? `<span class="status s-cancelled">${e.toRefund ? 'Refund to issue' : 'Refunded'}</span>`
    : e.cancelled ? '<span class="status s-cancelled">Cancelled</span>'
    : `<span class="status ${e.done ? 's-completed' : 's-placed'}">${e.done ? 'Cash collected' : 'Cash due'}</span>`;
  const ref = p && p.method !== 'cod' ? `<p class="muted small">Ref <code>${esc(p.id)}</code>${p.refundRef ? ` · refund <code>${esc(p.refundRef)}</code>` : ''}${p.refundIssued ? ` · issued ${when(p.refundIssued)}` : ''}</p>` : '';
  return `<div class="row-card card pay-row"><div class="rc-main"><span class="admin-ic">${icon}</span><div>
      <b>${esc(e.who || 'Customer')}</b> <span class="muted small">· ${label} #${esc(e.rec.id)}</span>
      <p class="muted small">${esc(e.what)} · ${when(e.at)} · ${esc(payLabel(p, p?.codText || 'Cash on delivery').replace(/^\S+\s/, ''))}</p>${ref}</div></div>
    <div class="rc-actions"><span class="price">${inr(+e.amount || 0)}</span>${pill}${e.toRefund ? `<button class="btn btn-sm btn-primary" data-act="pay-refund-done" data-id="${e.kind}:${esc(e.rec.id)}">Mark refund issued</button>` : ''}</div></div>`;
}

export function adminPayments() {
  const all = entries();
  const online = all.filter((e) => e.type === 'online'), refunded = all.filter((e) => e.type === 'refunded');
  const cod = all.filter((e) => e.type === 'cod' && !e.cancelled), codDue = cod.filter((e) => !e.done);
  const mode = payMode(), test = String(CONFIG.payments?.razorpayKeyId || '').startsWith('rzp_test_');
  const modeLine = mode === 'demo' ? '🧪 <b>Demo mode</b> — payments are simulated, no money moves.'
    : test ? '🧪 <b>Razorpay test mode</b> — no real money. Payments appear in the Razorpay Dashboard with Test Mode on.'
    : '🟢 <b>Razorpay live</b> — real payments. Settlements reach your bank account from Razorpay.';
  const q = state.q.trim().toLowerCase();
  const list = all.filter((e) => (state.filter === 'all' || (state.filter === 'refund' ? e.toRefund : state.filter === 'cod' ? e.type === 'cod' : e.type === state.filter))
    && (!q || [e.who, e.rec.id, e.rec.payment?.id].some((v) => String(v || '').toLowerCase().includes(q))));
  const chips = [['all', 'All', all.length], ['online', 'Paid online', online.length], ['cod', 'Cash', cod.length], ['refunded', 'Refunded', refunded.length], ['refund', 'Refunds to issue', refundsToIssue()]];
  return `<p class="pay-mode card">${modeLine}${mode === 'razorpay' ? ' <a href="https://dashboard.razorpay.com/app/payments" target="_blank" rel="noopener">Open Razorpay Dashboard →</a>' : ''}</p>
    <div class="pay-stats">
      <div class="card"><small>Collected online</small><b>${inr(sum(online))}</b><span>${online.length} payment${online.length === 1 ? '' : 's'}</span></div>
      <div class="card"><small>Cash collected</small><b>${inr(sum(cod.filter((e) => e.done)))}</b><span>${cod.length - codDue.length} delivered / completed</span></div>
      <div class="card"><small>Cash still due</small><b>${inr(sum(codDue))}</b><span>${codDue.length} open order${codDue.length === 1 ? '' : 's'} & booking${codDue.length === 1 ? '' : 's'}</span></div>
      <div class="card"><small>Refunded</small><b>${inr(sum(refunded))}</b><span>${refunded.length} refund${refunded.length === 1 ? '' : 's'}${refundsToIssue() ? ` · <b class="warn-text">${refundsToIssue()} to issue</b>` : ''}</span></div>
    </div>
    ${refundsToIssue() ? '<p class="muted small">⚠️ <b>Refunds to issue:</b> these online payments were cancelled. Refund each one in the Razorpay Dashboard (Payments → open the payment → Refund), then press <b>Mark refund issued</b>.</p>' : ''}
    <div class="admin-tools"><div class="search-row slim"><span>🔍</span><input id="pay-q" placeholder="Search name, order no. or payment ID…" value="${esc(state.q)}" /></div></div>
    <div class="chips">${chips.map(([k, l, n]) => `<button class="chip ${state.filter === k ? 'on' : ''}" data-act="pay-filter" data-id="${k}">${l} <small>${n}</small></button>`).join('')}</div>
    <div class="row-list">${list.length ? list.map(row).join('') : '<p class="muted center">No payments here yet.</p>'}</div>`;
}

export const paylogActions = {
  'pay-filter': ({ id }) => { state.filter = id; render(); },
  'pay-refund-done': ({ id }) => {
    const [kind, rid] = id.split(':'), key = KIND[kind][2];
    const rec = S()[key].find((x) => x.id === rid);
    const ref = prompt(`Refund ${inr(rec.payment.amount)} for payment ${rec.payment.id}.\nRazorpay refund ID (rfnd_…) after refunding it in the Razorpay Dashboard:`, '');
    if (ref === null) return;
    store.set((st) => ({ [key]: st[key].map((x) => (x.id === rid ? { ...x, payment: { ...x.payment, refundIssued: now(), ...(ref.trim() ? { refundRef: ref.trim() } : {}) } } : x)) }));
    toast('Refund marked as issued'); render();
  },
};

document.addEventListener('input', (e) => {
  if (e.target.id !== 'pay-q') return;
  state.q = e.target.value;
  const pos = e.target.selectionStart;
  render();
  const el = document.getElementById('pay-q'); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
});
