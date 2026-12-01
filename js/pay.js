// Payments: Cash on delivery, UPI and cards.
//
// pay({ amount, title, cod }) opens the payment sheet and resolves with a payment record,
// or null if the customer closes it. The order / booking is created only after that.
//
// Modes (config.js → payments.mode)
//   'demo'      No real money. The sheet simulates UPI and card payments.
//               Test failure: UPI ID containing "fail" (e.g. fail@upi) or card 4000 0000 0000 0002.
//   'razorpay'  Real payments through Razorpay Checkout (UPI, cards, netbanking, wallets).
//               Needs payments.razorpayKeyId in config.js and the two server functions in api/
//               (RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET as environment variables on Vercel).
//
// Card numbers and CVVs are never stored — only the method, the last 4 digits and the payment ID.

import { CONFIG } from './config.js';
import { uid, now } from './store.js';
import { esc, inr, openModal, closeModal, toast, S } from './app.js';

const P = () => CONFIG.payments || { mode: 'demo' };
export const payMode = () => P().mode || 'demo';

const UPI_APPS = [['gpay', 'Google Pay', '#1a73e8'], ['phonepe', 'PhonePe', '#5f259f'], ['paytm', 'Paytm', '#00baf2'], ['bhim', 'BHIM', '#f47b20']];

let pending = null; // { resolve, amount, title, cod }

/** Human label for a payment record, e.g. "Paid online · UPI (Google Pay)". */
export function payLabel(p, codText = 'Cash on delivery') {
  if (!p || p.method === 'cod') return `💵 ${p?.codText || codText}`;
  const how = p.method === 'upi' ? `UPI${p.detail ? ` (${p.detail})` : ''}` : p.method === 'card' ? `Card${p.detail ? ` ${p.detail}` : ''}` : 'Online';
  if (p.status === 'refunded') return `↩️ Refunded to ${how}`;
  return `✅ Paid online · ${how}`;
}
export const isPaidOnline = (p) => p && p.method !== 'cod' && p.status === 'paid';

/** Refund record for a cancelled online payment (demo: instant; razorpay: done from the dashboard / API). */
export const refundOf = (p) => (isPaidOnline(p) ? { ...p, status: 'refunded', refundedAt: now(), refundRef: `rfnd_${uid('').toLowerCase()}` } : p);

/**
 * Opens the payment sheet.
 * @param amount  rupees
 * @param title   e.g. "Medicine order"
 * @param cod     false, or a label: "Cash on delivery" / "Pay at sample collection"
 */
export function pay({ amount, title, cod = 'Cash on delivery' }) {
  return new Promise((resolve) => {
    // Let any sheet that is closing (e.g. the address picker) finish first.
    setTimeout(() => { pending = { resolve, amount, title, cod, method: cod ? 'cod' : 'upi', app: 'gpay' }; sheet(); }, 60);
  });
}

function sheet(error = '') {
  const s = pending;
  if (!s) return;
  s.external = false;
  const opt = (id, icon, label, sub) => `<label class="pay-opt ${s.method === id ? 'on' : ''}"><input type="radio" name="pay-method" value="${id}" ${s.method === id ? 'checked' : ''} /><span class="po-ic">${icon}</span><span><b>${label}</b><small>${sub}</small></span></label>`;
  openModal(`
    <div class="modal-body pay-sheet">
      <h2>Payment</h2>
      <p class="muted small">${esc(s.title)} · <b>${inr(s.amount)}</b></p>
      ${payMode() === 'demo' ? '<p class="pay-demo">🧪 Demo mode — no money is charged. Test card <code>4111 1111 1111 1111</code>, any future expiry, any CVV.</p>'
        : String(P().razorpayKeyId).startsWith('rzp_test_') ? '<p class="pay-demo">🧪 Razorpay test mode — no real money. UPI ID <code>success@razorpay</code> (or <code>failure@razorpay</code>), or a Razorpay test card.</p>' : ''}
      ${error ? `<p class="pay-err">✕ ${esc(error)}</p>` : ''}
      <form data-pay-form>
        <div class="pay-opts">
          ${opt('upi', '⚡', 'UPI', 'Google Pay, PhonePe, Paytm, BHIM or any UPI app')}
          ${s.method === 'upi' && payMode() === 'demo' ? `<div class="pay-detail">
            <div class="upi-apps">${UPI_APPS.map(([id, name, c]) => `<button type="button" class="upi-app ${s.app === id ? 'on' : ''}" data-upi-app="${id}" style="--c:${c}"><span>${name[0]}</span>${name}</button>`).join('')}</div>
            <label class="field"><span>or pay with a UPI ID</span><input name="vpa" placeholder="yourname@okbank" autocomplete="off" inputmode="email" value="${esc(s.vpa || '')}" /></label>
          </div>` : ''}
          ${opt('card', '💳', 'Debit / credit card', 'Visa, Mastercard, RuPay')}
          ${s.method === 'card' && payMode() === 'demo' ? `<div class="pay-detail card-fields">
            <label class="field"><span>Card number</span><input name="cardno" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" maxlength="23" required /></label>
            <div class="loc-fields">
              <label class="field"><span>Expiry</span><input name="exp" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5" required /></label>
              <label class="field"><span>CVV</span><input name="cvv" inputmode="numeric" autocomplete="cc-csc" placeholder="•••" maxlength="4" type="password" required /></label>
            </div>
            <label class="field"><span>Name on card</span><input name="cardname" autocomplete="cc-name" required /></label>
          </div>` : ''}
          ${s.cod ? opt('cod', '💵', esc(s.cod), 'Pay in cash or by UPI when it arrives') : ''}
        </div>
        <button class="btn btn-primary btn-block pay-go">${s.method === 'cod' ? 'Confirm order' : `Pay ${inr(s.amount)}`}</button>
        <p class="muted small center">🔒 ${payMode() === 'demo' ? 'Simulated payment for testing' : 'Payments are processed securely by Razorpay'} · <a href="#/legal/refunds" data-act="close-modal">Refund policy</a></p>
      </form>
    </div>`, 'modal-login modal-pay');
}

function processing(text) {
  openModal(`<div class="modal-body pay-sheet center"><div class="pay-spin" aria-hidden="true"></div><h2>${esc(text)}</h2><p class="muted small">Please don't close this window.</p></div>`, 'modal-login modal-pay');
}

function done(payment) {
  const s = pending; pending = null;
  closeModal();
  s?.resolve(payment);
}

const record = (method, detail, extra = {}) => ({ id: extra.id || `pay_${payMode() === 'demo' ? 'demo_' : ''}${uid('').toLowerCase()}`, provider: payMode(), method, detail, status: 'paid', amount: pending.amount, at: now(), ...extra });

async function submit(form) {
  const s = pending, f = new FormData(form);
  if (s.method === 'cod') return done({ id: uid('COD'), provider: 'cod', method: 'cod', status: 'cod', amount: s.amount, codText: s.cod, at: now() });
  // Razorpay: card / UPI details are entered in Razorpay's own secure window, never in our page
  if (payMode() === 'razorpay') return razorpay(s, '');

  let detail = '', fail = false;
  if (s.method === 'upi') {
    const vpa = String(f.get('vpa') || '').trim();
    if (vpa && !/^[\w.\-]{2,}@[a-z][a-z0-9]{1,}$/i.test(vpa)) return sheet('That UPI ID doesn\'t look right — it should be like name@okbank');
    s.vpa = vpa;
    detail = vpa || UPI_APPS.find(([id]) => id === s.app)[1];
    fail = /fail/i.test(vpa);
  } else {
    const no = String(f.get('cardno') || '').replace(/\D/g, ''), exp = String(f.get('exp') || '');
    if (no.length < 12 || !luhn(no)) return sheet('Please check the card number');
    const [mm, yy] = exp.split('/').map(Number);
    if (!(mm >= 1 && mm <= 12) || !(yy >= 0) || new Date(2000 + yy, mm) < new Date()) return sheet('Please check the expiry date (MM/YY)');
    if (!/^\d{3,4}$/.test(String(f.get('cvv') || ''))) return sheet('Please enter the 3-digit CVV');
    detail = `•••• ${no.slice(-4)}`;
    fail = no.endsWith('0002');
  }


  // demo: pretend to talk to the bank / UPI app
  processing(s.method === 'upi' ? `Approve ₹${s.amount} in ${vpaOrApp(s)}…` : 'Contacting your bank…');
  await new Promise((r) => setTimeout(r, 1600));
  if (fail) return sheet(s.method === 'upi' ? 'Payment declined in the UPI app. No money was deducted — please try again or choose another method.' : 'Your bank declined this card. No money was deducted — try another card or UPI.');
  done(record(s.method, detail));
  toast(`Payment of ${inr(s.amount)} successful`);
}
const vpaOrApp = (s) => s.vpa || UPI_APPS.find(([id]) => id === s.app)[1];
function luhn(n) {
  let sum = 0;
  for (let i = 0; i < n.length; i++) { let d = +n[n.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } sum += d; }
  return sum % 10 === 0;
}

/* ───────── live mode: Razorpay Checkout ───────── */
// The phone apps load the site from the device, so they call the server functions on the live site.
const apiBase = () => P().apiBase || (window.Capacitor?.isNativePlatform?.() ? 'https://beekey-medics.vercel.app' : '');
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((res, rej) => document.head.append(Object.assign(document.createElement('script'), { src: 'https://checkout.razorpay.com/v1/checkout.js', onload: res, onerror: () => rej(new Error('Could not load Razorpay')) })));
}
async function razorpay(s, detail) {
  processing('Opening secure payment…');
  try {
    await loadRazorpay();
    // 1. our server creates the Razorpay order (the secret key never reaches the browser)
    const r = await fetch(`${apiBase()}/api/pay/order`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ amount: s.amount, receipt: uid('RC') }) });
    if (!r.ok) {
      const why = r.status === 404 || r.status === 501 ? 'Online payment isn\'t set up on this server yet — please choose cash on delivery for now.' : (await r.json().catch(() => ({}))).error || 'Could not start the payment';
      throw new Error(why);
    }
    const order = await r.json();
    const rzp = new window.Razorpay({
      key: P().razorpayKeyId, order_id: order.id, amount: order.amount, currency: 'INR', name: 'Beekey Medics', description: s.title,
      prefill: { method: s.method, name: S().user?.name || '', contact: S().user?.phone ? `+91${S().user.phone}` : '' },
      theme: { color: '#1a73e8' },
      modal: { ondismiss: () => sheet('Payment cancelled — no money was deducted.') },
      handler: async (resp) => {
        // 2. our server checks Razorpay's signature before we trust the payment
        const v = await fetch(`${apiBase()}/api/pay/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(resp) });
        if (!v.ok) return sheet('We could not confirm this payment. If money was deducted it will be refunded automatically.');
        done(record(s.method, detail, { id: resp.razorpay_payment_id, orderId: resp.razorpay_order_id }));
        toast(`Payment of ${inr(s.amount)} successful`);
      },
    });
    rzp.on('payment.failed', (e) => sheet(e.error?.description || 'Payment failed — please try again.'));
    s.external = true; closeModal(); // Razorpay shows its own window
    rzp.open();
  } catch (e) { sheet(e.message); }
}

/* ───────── sheet events ───────── */
document.addEventListener('change', (e) => {
  if (!pending || e.target.name !== 'pay-method') return;
  pending.method = e.target.value; sheet();
});
document.addEventListener('click', (e) => {
  const app = e.target.closest?.('[data-upi-app]');
  if (!app || !pending) return;
  pending.app = app.dataset.upiApp; pending.vpa = '';
  document.querySelectorAll('.upi-app').forEach((b) => b.classList.toggle('on', b === app));
  const v = document.querySelector('[data-pay-form] [name=vpa]'); if (v) v.value = '';
});
document.addEventListener('input', (e) => {
  if (e.target.name === 'vpa' && e.target.value) document.querySelectorAll('.upi-app').forEach((x) => x.classList.remove('on'));
  if (e.target.name === 'cardno') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
  if (e.target.name === 'exp') e.target.value = e.target.value.replace(/[^\d]/g, '').slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2');
});
document.addEventListener('submit', (e) => {
  if (!e.target.matches?.('[data-pay-form]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  submit(e.target);
}, true);
// Closing the sheet without paying cancels it.
document.getElementById('modal')?.addEventListener('close', () => {
  setTimeout(() => { if (pending && !pending.external && !document.getElementById('modal').open) { const s = pending; pending = null; s.resolve(null); } }, 0);
});
