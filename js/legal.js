// Policy pages: Terms, Privacy, Cancellation/Returns/Refunds and the Platform (marketplace) disclaimer.
// Beekey Medics is a technology platform (an "intermediary" under the IT Act, 2000): medicines are
// sold by licensed partner pharmacies, consultations are given by independent registered doctors
// and tests are done by partner labs.
// ⚠️ Template text — have it reviewed by a lawyer and fill in CONFIG.company before launch.

import { CONFIG } from './config.js';
import { esc } from './app.js';

const C = () => CONFIG.company;
const updated = '27 November 2026';

export const LEGAL_PAGES = [
  ['platform', 'Platform disclaimer'],
  ['terms', 'Terms of use'],
  ['refunds', 'Cancellation, returns & refunds'],
  ['privacy', 'Privacy policy'],
];

/** One-line notice used in the footer, product pages and checkout. */
export const platformNote = () => `Beekey Medics is a technology platform connecting you with independent, licensed partners. Medicines are sold and delivered by partner pharmacies, consultations are provided by independent registered doctors and tests are performed by partner labs. <a href="#/legal/platform">Learn more</a>`;

const PAGES = {
  platform: () => `
    <p class="lead">Beekey Medics (“Beekey”, “we”) runs a website and mobile apps that connect you with <b>independent healthcare partners</b>. We do not manufacture, stock or sell medicines, and we do not practise medicine.</p>
    <h2>Who provides what</h2>
    <div class="legal-grid">
      <div class="card"><b>💊 Medicines</b><p>Sold, billed and dispensed by the <b>licensed partner pharmacy</b> that accepts your order, under its own drug licence. The pharmacy is responsible for the product, its quality, storage and the validity of the prescription.</p></div>
      <div class="card"><b>🩺 Consultations</b><p>Given by <b>independent registered medical practitioners</b> under the Telemedicine Practice Guidelines, 2020. Medical advice and prescriptions are the doctor's own professional responsibility.</p></div>
      <div class="card"><b>🧪 Lab tests</b><p>Sample collection, testing and reports are done by the <b>partner laboratory</b> you choose, which sets its own prices.</p></div>
      <div class="card"><b>🛵 Delivery</b><p>Done by independent <b>delivery partners</b> on behalf of the pharmacy.</p></div>
    </div>
    <h2>What Beekey does</h2>
    <p>We provide the technology: search and listings, ordering, routing your order to the nearest partner, booking, order tracking, customer support and handling of complaints. We verify partners' licences and registrations before they can list on the platform, but we are not a party to the sale of medicines or to the doctor–patient relationship.</p>
    <h2>Important</h2>
    <ul><li>Content on the platform is for information only and is not a substitute for advice from a qualified doctor.</li><li>Prescription (Rx) medicines are dispensed only against a valid prescription, as checked by the pharmacist.</li><li><b>Not for emergencies.</b> In an emergency call <b>108</b> or go to the nearest hospital.</li></ul>`,

  terms: () => `
    <p class="lead">By using the Beekey Medics website or apps you agree to these terms.</p>
    <h2>1. The platform</h2><p>Beekey is an intermediary platform as described in the <a href="#/legal/platform">Platform disclaimer</a>. Contracts for medicines, consultations and tests are between you and the partner providing them.</p>
    <h2>2. Your account</h2><p>You must be 18 or older (or use the platform through a parent or guardian), give correct details and keep your login private. You are responsible for activity on your account, including bookings for family members.</p>
    <h2>3. Orders and prescriptions</h2><p>Prices are set by partners and shown inclusive of taxes. An order is confirmed only when a partner pharmacy accepts it. Rx medicines need a valid prescription from a registered doctor; the pharmacist may refuse or reduce quantities if the prescription is not valid. Some items may be substituted only with your consent.</p>
    <h2>4. Consultations</h2><p>Online consultations are not suitable for emergencies or conditions that need a physical examination. The doctor may decline to prescribe certain medicines over teleconsultation as required by law.</p>
    <h2>5. Payments</h2><p>Medicines can be paid online (UPI, debit / credit card) or by cash / UPI on delivery. Online consultations are paid online when booking. Lab tests can be paid online or at the time of sample collection / at the lab. Online payments are processed by a licensed payment gateway; Beekey Medics does not store card details. Refunds follow the <a href="#/legal/refunds">refund policy</a>.</p>
    <h2>6. Acceptable use</h2><p>Do not misuse the platform, upload false prescriptions, harass partners or try to resell prescription medicines.</p>
    <h2>7. Liability</h2><p>To the extent allowed by law, Beekey is not liable for the products or services provided by partners, but we will help you resolve any complaint with the partner concerned.</p>
    <h2>8. Grievances</h2><p>Grievance Officer: <b>${esc(C().grievanceOfficer)}</b>, ${esc(C().legalName)}, ${esc(C().address)}. Email: <a href="mailto:${esc(C().grievanceEmail)}">${esc(C().grievanceEmail)}</a>. We acknowledge complaints within 48 hours and aim to resolve them within 30 days.</p>
    <h2>9. Governing law</h2><p>These terms are governed by the laws of India, with courts at the registered office having jurisdiction.</p>`,

  refunds: () => `
    <p class="lead">How to cancel an order or booking, return a product and get your money back.</p>
    <h2>Cancelling a medicine order</h2>
    <ul><li>You can cancel free of charge from <b>My orders → Cancel order</b> until the delivery partner picks the order up from the pharmacy.</li><li>After pickup the order can no longer be cancelled in the app — please refuse delivery or contact support.</li><li>The pharmacy may cancel an order if items are unavailable or the prescription is not valid; you will be told the reason.</li></ul>
    <h2>Returns</h2>
    <ul><li>Request a return within <b>${CONFIG.returnDays} days of delivery</b> from <b>My orders → Return / refund</b> if an item is damaged, expired, wrong or missing.</li><li>For safety reasons opened medicines, temperature-sensitive items (insulin, vaccines), and items without the original strip/pack cannot be returned unless they were wrong, damaged or expired on delivery.</li><li>The partner pharmacy reviews the request (usually within 48 hours). Approved items are collected or the amount is adjusted.</li></ul>
    <h2>Refunds</h2>
    <ul><li><b>Cash on delivery:</b> nothing is charged for cancelled orders. For approved returns we refund to your UPI ID or bank account within <b>5–7 working days</b>.</li><li><b>Online payments (UPI / card):</b> if you cancel before pickup, or the pharmacy, doctor or lab cancels, the full amount is refunded automatically to the same UPI / card within <b>5–7 working days</b>. Approved returns are refunded the same way.</li><li>You can follow the status (Requested → Approved → Refunded) under My orders.</li></ul>
    <h2>Doctor consultations</h2><ul><li>Cancel free of charge up to the start of the slot from <b>My orders → Consultations</b>.</li><li>If the doctor does not join, the consultation is rescheduled or fully refunded.</li></ul>
    <h2>Lab tests</h2><ul><li>Cancel free of charge until the sample is collected.</li><li>If a sample has to be re-collected because of a lab error, there is no extra charge.</li></ul>
    <h2>Need help?</h2><p>Chat with us on <a href="https://wa.me/${esc(CONFIG.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a> or email <a href="mailto:${esc(CONFIG.supportEmail)}">${esc(CONFIG.supportEmail)}</a>.</p>`,

  privacy: () => `
    <p class="lead">We collect only what is needed to deliver your healthcare orders and protect it under the Digital Personal Data Protection Act, 2023.</p>
    <h2>What we collect</h2><ul><li>Account: name, mobile number, delivery address and location you confirm on the map.</li><li>Orders and bookings, prescriptions you upload or that a doctor issues to you, consultation notes and lab reports.</li><li>Delivery partners: live location while they share it during a delivery.</li></ul>
    <h2>How we use it</h2><p>To route orders to the nearest partner, share the information a partner needs to fulfil your order (e.g. your address with the pharmacy and rider, your prescription with the pharmacist or lab), for support, safety, fraud prevention and to meet legal obligations. We do <b>not</b> sell your personal data.</p>
    <h2>Health data</h2><p>Prescriptions and reports are shared only with the partners involved in your care and are stored on servers in India.</p>
    <h2>Your rights</h2><p>You can access, correct or delete your data, and withdraw consent, by writing to <a href="mailto:${esc(C().grievanceEmail)}">${esc(C().grievanceEmail)}</a>. Some records (e.g. prescriptions) must be kept for the period required by law.</p>
    <h2>Contact</h2><p>${esc(C().legalName)}, ${esc(C().address)}.</p>`,
};

export function viewLegal({ page }) {
  const p = PAGES[page] ? page : 'platform';
  return `
  <section class="wrap section page-head legal">
    <div class="legal-nav">${LEGAL_PAGES.map(([id, label]) => `<a class="chip ${id === p ? 'on' : ''}" href="#/legal/${id}">${label}</a>`).join('')}</div>
    <h1>${LEGAL_PAGES.find(([id]) => id === p)[1]}</h1>
    <p class="muted small">Last updated ${updated}</p>
    <article class="legal-body">${PAGES[p]()}</article>
  </section>`;
}
