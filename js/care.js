// Cancellations, returns and refunds.
//
// Medicine orders  – customer can cancel until the rider picks the order up; the pharmacy can
//                    decline a new order (out of stock / invalid prescription).
//                  – after delivery the customer can request a return within CONFIG.returnDays:
//                    requested → approved / rejected (pharmacy) → refunded (Beekey admin).
// Consultations    – cancel until the slot starts.   Lab tests – cancel until sample collection.
// Cancelling something paid online refunds it to the same UPI / card automatically (see pay.js).
// Returns after delivery are refunded to the customer's UPI ID / bank, or to the original online payment.

import { CONFIG } from './config.js';
import { store, now } from './store.js';
import { SHOPS, byId } from './data.js';
import { esc, inr, S, openModal, closeModal, toast, render, fmtTime } from './app.js';
import { isPaidOnline, refundOf } from './pay.js';

export const CANCELLABLE = ['placed', 'accepted', 'ready'];   // before pickup
const RET_LABEL = { requested: 'Return requested', approved: 'Return approved', rejected: 'Return declined', refunded: 'Refunded' };
const RET_CLASS = { requested: 'placed', approved: 'accepted', rejected: 'cancelled', refunded: 'completed' };
export const retPill = (r) => `<span class="status s-${RET_CLASS[r.status]}">${RET_LABEL[r.status]}</span>`;
const DAY = 864e5;

const deliveredAt = (o) => o.timeline?.find((t) => t.s === 'delivered')?.at;
export const canReturn = (o) => o.status === 'delivered' && !o.ret && o.items.length && Date.now() - Date.parse(deliveredAt(o) || 0) < CONFIG.returnDays * DAY;
const patchOrder = (id, fn) => store.set(({ orders }) => ({ orders: orders.map((o) => (o.id === id ? fn(o) : o)) }));

/** Box on the order tracking page: cancel button, return button or the return's progress. */
export function orderCareBox(o) {
  if (o.status === 'cancelled') {
    return `<div class="card care-box cancelled"><b>✕ Order cancelled</b><p class="muted small">${o.cancel?.by === 'shop' ? `Declined by the pharmacy — ${esc(o.cancel.reason)}` : `You cancelled this order${o.cancel?.reason ? ` · ${esc(o.cancel.reason)}` : ''}`} · ${fmtTime(o.cancel?.at || o.createdAt)}</p>
      <p class="small">${o.payment?.status === 'refunded' ? `↩️ ${inr(o.payment.amount)} refunded to your ${o.payment.method === 'upi' ? 'UPI' : 'card'} · 5–7 working days · Ref ${esc(o.payment.refundRef)}` : '💵 Nothing was charged (cash on delivery).'}</p></div>`;
  }
  if (o.ret) {
    const r = o.ret;
    const steps = ['requested', r.status === 'rejected' ? 'rejected' : 'approved', 'refunded'];
    const at = (s) => r.history?.find((h) => h.s === s)?.at;
    return `<div class="card care-box"><div class="oc-top"><b>↩️ Return & refund</b>${retPill(r)}</div>
      <p class="small">${r.items.map((id) => esc(o.items.find((i) => i.id === id)?.name || id)).join(', ')} · ${esc(r.reason)}</p>
      <ol class="ret-steps">${steps.map((s) => `<li class="${at(s) ? 'done' : ''}"><b>${RET_LABEL[s]}</b><small>${at(s) ? fmtTime(at(s)) : s === 'refunded' ? `to ${esc(r.upi || 'your UPI / bank')} · 5–7 days` : 'Pharmacy reviews in 48 h'}</small></li>`).join('')}</ol>
      ${r.status === 'rejected' ? `<p class="small warn-txt">Reason: ${esc(r.note || 'Not eligible for return')}. Need help? <a href="https://wa.me/${CONFIG.whatsapp}" target="_blank" rel="noopener">WhatsApp us</a></p>` : ''}
      <p class="muted small">Refund amount: <b>${inr(r.amount)}</b>${r.refundRef ? ` · Ref ${esc(r.refundRef)}` : ''}</p></div>`;
  }
  if (CANCELLABLE.includes(o.status)) return `<button class="btn btn-sm btn-ghost danger btn-block" data-act="order-cancel" data-id="${o.id}">Cancel order</button><p class="muted small center">Free cancellation until the delivery partner picks up your order · <a href="#/legal/refunds">Policy</a></p>`;
  if (canReturn(o)) return `<button class="btn btn-sm btn-ghost btn-block" data-act="order-return" data-id="${o.id}">↩️ Return / refund an item</button><p class="muted small center">Damaged, wrong, missing or expired? Request within ${CONFIG.returnDays} days · <a href="#/legal/refunds">Policy</a></p>`;
  return '';
}

/* ───────── pharmacy side ───────── */
export function shopReturns(me) {
  const list = S().orders.filter((o) => o.shopId === me.id && o.ret).sort((a, b) => b.ret.at.localeCompare(a.ret.at));
  if (!list.length) return '';
  return `<h2>Returns & refunds</h2><div class="row-list">${list.map((o) => `
    <div class="row-card card col"><div class="oc-top"><b>#${o.id} · ${esc(o.customer.name)}</b>${retPill(o.ret)}</div>
      <p class="small">${o.ret.items.map((id) => esc(o.items.find((i) => i.id === id)?.name || id)).join(', ')} · <b>${inr(o.ret.amount)}</b></p>
      <p class="small">🗒 ${esc(o.ret.reason)}${o.ret.details ? ` — “${esc(o.ret.details)}”` : ''}</p>
      ${o.ret.status === 'requested' ? `<div class="rc-actions"><button class="btn btn-sm btn-primary" data-act="ret-approve" data-id="${o.id}">Approve return</button><button class="btn btn-sm btn-ghost danger" data-act="ret-reject" data-id="${o.id}">Decline</button></div>` : ''}
    </div>`).join('')}</div>`;
}

/* ───────── admin side ───────── */
export function adminReturns() {
  const rets = S().orders.filter((o) => o.ret).sort((a, b) => b.ret.at.localeCompare(a.ret.at));
  const cancels = S().orders.filter((o) => o.status === 'cancelled').length + S().appointments.filter((a) => a.status === 'cancelled').length + S().labBookings.filter((b) => b.status === 'cancelled').length;
  return `<p class="muted small">${cancels} cancellation${cancels === 1 ? '' : 's'} so far. Returns are approved by the pharmacy; Beekey pays the refund and marks it here.</p>
    <div class="row-list">${rets.length ? rets.map((o) => `
    <div class="row-card card col"><div class="oc-top"><b>#${o.id} · ${esc(o.customer.name)} · ${esc(byId(SHOPS, o.shopId)?.name || '')}</b>${retPill(o.ret)}</div>
      <p class="small">${o.ret.items.map((id) => esc(o.items.find((i) => i.id === id)?.name || id)).join(', ')} · ${esc(o.ret.reason)} · refund <b>${inr(o.ret.amount)}</b> to ${esc(o.ret.upi || '—')}</p>
      ${o.ret.status === 'approved' ? `<div class="rc-actions"><button class="btn btn-sm btn-primary" data-act="ret-refund" data-id="${o.id}">Mark refunded</button></div>` : ''}
    </div>`).join('') : '<p class="muted center">No return requests.</p>'}</div>`;
}
export const pendingReturns = () => S().orders.filter((o) => o.ret && (o.ret.status === 'requested' || o.ret.status === 'approved')).length;

/* ───────── actions ───────── */
const REASONS = ['Ordered by mistake', 'Found it cheaper elsewhere', 'Delivery is taking too long', 'Need to change items or address', 'Other'];
const RET_REASONS = ['Damaged or leaking', 'Wrong item delivered', 'Item missing', 'Expired / near expiry', 'Other'];
const radios = (name, list) => list.map((r, i) => `<label class="check"><input type="radio" name="${name}" value="${esc(r)}" ${i ? '' : 'checked'} /> <span>${esc(r)}</span></label>`).join('');

export const careActions = {
  'order-cancel': ({ id }) => openModal(`<div class="modal-body care-modal"><h2>Cancel this order?</h2><p class="muted small">${isPaidOnline(S().orders.find((o) => o.id === id)?.payment) ? 'Your online payment will be refunded to the same UPI / card in 5–7 working days.' : 'Nothing is charged — you pay only on delivery.'}</p>
    <form data-form="cancel" data-id="${id}">${radios('reason', REASONS)}<button class="btn btn-primary btn-block danger-btn">Yes, cancel order</button></form></div>`, 'modal-login'),
  'order-return': ({ id }) => {
    const o = S().orders.find((x) => x.id === id);
    openModal(`<div class="modal-body care-modal"><h2>Return / refund</h2><p class="muted small">Sold by ${esc(byId(SHOPS, o.shopId)?.name || 'the partner pharmacy')}. They review requests within 48 hours.</p>
      <form data-form="return" data-id="${id}">
        <p class="small"><b>Which items?</b></p>${o.items.map((i) => `<label class="check"><input type="checkbox" name="items" value="${i.id}" checked /> <span>${esc(i.name)} × ${i.qty} · ${inr(i.price * i.qty)}</span></label>`).join('')}
        <p class="small"><b>What went wrong?</b></p>${radios('reason', RET_REASONS)}
        <label class="field"><span>Details (optional)</span><textarea name="details" rows="2" placeholder="e.g. The bottle seal was broken"></textarea></label>
        <label class="field"><span>Refund to UPI ID</span><input name="upi" required placeholder="yourname@upi" /></label>
        <button class="btn btn-primary btn-block">Request return</button></form></div>`, 'modal-login');
  },
  'shop-decline': ({ id }) => openModal(`<div class="modal-body care-modal"><h2>Decline order #${esc(id)}?</h2><p class="muted small">The customer is told the reason and nothing is charged.</p>
    <form data-form="decline" data-id="${id}">${radios('reason', ['Items out of stock', 'Prescription not valid', 'Shop closed', 'Other'])}<button class="btn btn-primary btn-block danger-btn">Decline order</button></form></div>`, 'modal-login'),
  'ret-approve': ({ id }) => { patchOrder(id, (o) => ({ ...o, ret: { ...o.ret, status: 'approved', history: [...o.ret.history, { s: 'approved', at: now() }] } })); toast('Return approved — Beekey will refund the customer'); render(); },
  'ret-reject': ({ id }) => {
    const note = prompt('Reason for declining (shown to the customer):', 'Opened medicines cannot be returned');
    if (note === null) return;
    patchOrder(id, (o) => ({ ...o, ret: { ...o.ret, status: 'rejected', note, history: [...o.ret.history, { s: 'rejected', at: now() }] } }));
    toast('Return declined', 'warn'); render();
  },
  'ret-refund': ({ id }) => {
    const ref = prompt('UPI / bank transaction reference:', '');
    if (ref === null) return;
    patchOrder(id, (o) => ({ ...o, ret: { ...o.ret, status: 'refunded', refundRef: ref.trim(), history: [...o.ret.history, { s: 'refunded', at: now() }] } }));
    toast('Marked as refunded'); render();
  },
  'appt-cancel': ({ id }) => {
    const paid = isPaidOnline(S().appointments.find((a) => a.id === id)?.payment);
    if (!confirm(`Cancel this consultation? ${paid ? 'Your payment will be refunded in 5–7 working days.' : 'You are not charged.'}`)) return;
    store.set(({ appointments }) => ({ appointments: appointments.map((a) => (a.id === id ? { ...a, status: 'cancelled', payment: refundOf(a.payment), cancel: { at: now(), by: 'customer' } } : a)) }));
    toast(paid ? 'Consultation cancelled — refund started' : 'Consultation cancelled', 'warn'); render();
  },
  'lab-cancel': ({ id }) => {
    const paid = isPaidOnline(S().labBookings.find((b) => b.id === id)?.payment);
    if (!confirm(`Cancel this lab test booking? ${paid ? 'Your payment will be refunded in 5–7 working days.' : 'You are not charged.'}`)) return;
    store.set(({ labBookings }) => ({ labBookings: labBookings.map((b) => (b.id === id ? { ...b, status: 'cancelled', payment: refundOf(b.payment), cancel: { at: now(), by: 'customer' } } : b)) }));
    toast(paid ? 'Lab booking cancelled — refund started' : 'Lab booking cancelled', 'warn'); render();
  },
};

/** Cancel / decline / return forms. Returns true if handled. */
export function handleCareSubmit(form) {
  const id = form.dataset.id, d = new FormData(form);
  if (form.dataset.form === 'cancel' || form.dataset.form === 'decline') {
    const o = S().orders.find((x) => x.id === id);
    if (!o || !CANCELLABLE.includes(o.status)) { closeModal(); toast('This order can no longer be cancelled — it is already on the way', 'warn'); render(); return true; }
    const by = form.dataset.form === 'decline' ? 'shop' : 'customer';
    const paid = isPaidOnline(o.payment);
    patchOrder(id, (x) => ({ ...x, status: 'cancelled', payment: refundOf(x.payment), cancel: { at: now(), by, reason: d.get('reason') }, timeline: [...x.timeline, { s: 'cancelled', at: now() }] }));
    closeModal(); toast(by === 'shop' ? `Order declined — the customer has been informed${paid ? ' and refunded' : ''}` : paid ? 'Order cancelled — refund started to your UPI / card' : 'Order cancelled. Nothing was charged.', 'warn'); render();
    return true;
  }
  if (form.dataset.form === 'return') {
    const o = S().orders.find((x) => x.id === id);
    const items = d.getAll('items');
    if (!items.length) { toast('Choose at least one item', 'warn'); return true; }
    const amount = o.items.filter((i) => items.includes(i.id)).reduce((s, i) => s + i.price * i.qty, 0);
    patchOrder(id, (x) => ({ ...x, ret: { status: 'requested', items, reason: d.get('reason'), details: d.get('details').trim(), upi: d.get('upi').trim(), amount, at: now(), history: [{ s: 'requested', at: now() }] } }));
    closeModal(); toast('Return requested — the pharmacy will review it within 48 hours'); render();
    return true;
  }
  return false;
}

