// Medicine catalogue management.
// • Pharmacies (partner dashboard → My products): mark items in / out of stock and submit new
//   medicines with a photo. New items go live after Beekey (admin) approves them.
// • Admin (Admin → Medicines): add, edit (price, MRP, photo, details), hide / show, approve or
//   reject pharmacy submissions. Edits to built-in items are stored as overrides.

import { store, uid, now } from './store.js';
import { MED_CATEGORIES, SHOPS, allProducts, stocks, syncProducts, syncNetwork, byId, isBuiltInMed } from './data.js';
import { FORM_LABELS } from './icons.js';
import { esc, inr, S, openModal, closeModal, toast, render, medPhoto } from './app.js';
import { imageField, pickedImage } from './media.js';

const ST = { active: ['Live', 'completed'], pending: ['Awaiting approval', 'placed'], hidden: ['Hidden', 'cancelled'], rejected: ['Rejected', 'cancelled'] };
const pill = (p) => { const [l, c] = ST[p.status || 'active']; return `<span class="status s-${c}">${l}</span>`; };
const off = (m) => (m.mrp > m.price ? Math.round((1 - m.price / m.mrp) * 100) : 0);

function upsertProduct(rec) {
  store.set(({ products }) => {
    const list = [...(products || [])], i = list.findIndex((p) => p.id === rec.id);
    if (i >= 0) list[i] = { ...list[i], ...rec }; else list.push(rec);
    return { products: list };
  });
  syncProducts(S().products);
}
function updateShop(id, fn) {
  const net = structuredClone(S().network);
  fn(net.shop.find((s) => s.id === id));
  store.set({ network: net });
  syncNetwork(net);
}

const row = (p, actions) => `<div class="prod-row card" data-name="${esc(`${p.name} ${p.brand || ''}`.toLowerCase())}">
  ${medPhoto(p, 'med-photo xs')}
  <div class="pr-main"><b>${esc(p.name)}</b> ${p.rx ? '<span class="tag-rx inline">Rx</span>' : ''}<p class="muted small">${esc(p.pack || '')} · ${inr(p.price)} <s>${inr(p.mrp)}</s>${off(p) ? ` · ${off(p)}% off` : ''} · ${esc(byId(MED_CATEGORIES, p.cat)?.name || p.cat)}</p></div>
  <div class="pr-actions">${actions}</div></div>`;

/* ───────── pharmacy: My products ───────── */
export function shopProducts(me) {
  const list = allProducts().filter((p) => !p.status || p.status === 'active' || (p.addedBy === me.id && p.status !== 'hidden'))
    .sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0) || a.name.localeCompare(b.name));
  const outCount = list.filter((p) => (!p.status || p.status === 'active') && !stocks(me, p)).length;
  return `<h2 id="products">💊 My products</h2>
    <div class="admin-tools"><div class="search-row slim"><span>🔍</span><input id="prod-q" placeholder="Search your products…" autocomplete="off" /></div>
      <button class="btn btn-primary" data-act="prod-edit" data-id="new:shop">＋ Add medicine</button></div>
    <p class="muted small">Tap to mark items <b>in</b> or <b>out of stock</b> — orders with out-of-stock items go to the next nearest pharmacy. ${outCount ? `<b>${outCount}</b> item(s) marked out of stock.` : 'Everything is in stock.'} New medicines appear for customers after Beekey checks them.</p>
    <div class="prod-list">${list.map((p) => {
      if (p.status === 'pending' || p.status === 'rejected') return row(p, pill(p));
      const on = stocks(me, p);
      return row(p, `<button class="stock-tog ${on ? 'on' : 'off'}" data-act="prod-stock" data-id="${p.id}">${on ? '✔ In stock' : '✕ Out of stock'}</button>`);
    }).join('')}</div>`;
}

/* ───────── admin: Medicines tab ───────── */
export function adminProducts() {
  const all = allProducts().filter((p) => p.status !== 'rejected');
  const pending = all.filter((p) => p.status === 'pending');
  const rest = all.filter((p) => p.status !== 'pending').sort((a, b) => a.name.localeCompare(b.name));
  const by = (p) => (p.addedBy && p.addedBy !== 'admin' ? ` · from ${esc(byId(SHOPS, p.addedBy)?.name || 'a pharmacy')}` : '');
  return `<div class="admin-tools"><div class="search-row slim"><span>🔍</span><input id="prod-q" placeholder="Search medicines…" autocomplete="off" /></div>
      <button class="btn btn-primary" data-act="prod-edit" data-id="new:admin">＋ Add medicine</button></div>
    ${pending.length ? `<h3>Waiting for approval (${pending.length})</h3><div class="prod-list">${pending.map((p) => row(p, `<small class="muted">${by(p).slice(3)}</small><button class="btn btn-sm btn-ghost" data-act="prod-edit" data-id="${p.id}:admin">Edit</button><button class="btn btn-sm btn-primary" data-act="prod-status" data-id="${p.id}:active">Approve</button><button class="btn btn-sm btn-ghost danger" data-act="prod-status" data-id="${p.id}:rejected">Reject</button>`)).join('')}</div><h3>Catalogue</h3>` : ''}
    <p class="muted small">${rest.filter((p) => !p.status || p.status === 'active').length} medicines live. Edit price, MRP, photo and details, or hide an item from customers.</p>
    <div class="prod-list">${rest.map((p) => row(p, `${pill(p)}<button class="btn btn-sm btn-ghost" data-act="prod-edit" data-id="${p.id}:admin">Edit</button>${p.status === 'hidden' ? `<button class="btn btn-sm btn-ghost" data-act="prod-status" data-id="${p.id}:active">Show</button>` : `<button class="btn btn-sm btn-ghost" data-act="prod-status" data-id="${p.id}:hidden">Hide</button>`}`)).join('')}</div>`;
}
export const pendingProducts = () => allProducts().filter((p) => p.status === 'pending').length;

/* ───────── add / edit form ───────── */
function productForm(p, mode) {
  const opt = (list, val) => list.map(([v, l]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('');
  openModal(`
    <div class="modal-hero"><span class="role-icon">💊</span><div><h2>${p ? 'Edit medicine' : 'Add a medicine'}</h2><p class="muted">${mode === 'shop' ? 'Beekey checks new items before customers see them' : 'Changes go live on every phone instantly'}</p></div></div>
    <form class="modal-body" data-form="product" data-mode="${mode}" data-id="${p ? esc(p.id) : ''}">
      ${imageField('image', p?.image || '', 'Product photo', 'Clear photo of the pack · JPG or PNG')}
      <label class="field"><span>Medicine name & strength *</span><input name="name" required maxlength="80" value="${esc(p?.name || '')}" placeholder="e.g. Dolo 650mg" /></label>
      <label class="field"><span>Brand / manufacturer</span><input name="brand" maxlength="60" value="${esc(p?.brand || '')}" placeholder="e.g. Micro Labs" /></label>
      <div class="loc-fields">
        <label class="field"><span>Category</span><select name="cat">${opt(MED_CATEGORIES.filter((c) => c.id !== 'all').map((c) => [c.id, c.name]), p?.cat || 'fever')}</select></label>
        <label class="field"><span>Form</span><select name="form">${opt(Object.entries(FORM_LABELS), p?.form || 'tablet')}</select></label>
      </div>
      <label class="field"><span>Pack size *</span><input name="pack" required maxlength="40" value="${esc(p?.pack || '')}" placeholder="e.g. Strip of 15 tablets" /></label>
      <div class="loc-fields">
        <label class="field"><span>MRP (₹) *</span><input name="mrp" type="number" min="1" step="0.5" required value="${p?.mrp ?? ''}" /></label>
        <label class="field"><span>Selling price (₹) *</span><input name="price" type="number" min="1" step="0.5" required value="${p?.price ?? ''}" /></label>
      </div>
      <label class="check"><input type="checkbox" name="rx" ${p?.rx ? 'checked' : ''} /> <span>Prescription required (Schedule H / H1)</span></label>
      <button class="btn btn-primary btn-block">${p ? 'Save changes' : mode === 'shop' ? 'Submit for approval' : 'Add & publish'}</button>
    </form>`, 'modal-login');
}

export const catalogActions = {
  'prod-edit': ({ id }) => { const [pid, mode] = id.split(':'); productForm(pid === 'new' ? null : allProducts().find((p) => p.id === pid), mode); },
  'prod-status': ({ id }) => {
    const [pid, status] = id.split(':');
    const p = allProducts().find((x) => x.id === pid);
    upsertProduct({ id: pid, status, ...(status === 'active' && p.status === 'pending' ? { approvedAt: now() } : {}) });
    toast({ active: `${p.name} is live`, hidden: `${p.name} hidden from customers`, rejected: `${p.name} rejected` }[status], status === 'active' ? 'ok' : 'warn');
    render();
  },
  'prod-stock': ({ id }) => {
    const me = S().partner && byId(SHOPS, S().partner.id), p = allProducts().find((x) => x.id === id);
    if (!me || !p) return;
    if (stocks(me, p)) updateShop(me.id, (s) => { s.out = [...new Set([...(s.out || []), id])]; });
    else {
      updateShop(me.id, (s) => { s.out = (s.out || []).filter((x) => x !== id); });
      if (p.shops && !p.shops.includes(me.id)) upsertProduct({ id, shops: [...p.shops, me.id] });
    }
    render();
  },
};

/** Product form submit. Returns true if handled. */
export function handleCatalogSubmit(form) {
  if (form.dataset.form !== 'product') return false;
  const d = Object.fromEntries(new FormData(form));
  d.rx = form.querySelector('[name=rx]').checked;
  d['image-remove'] = form.querySelector('[name="image-remove"]')?.checked;
  const mrp = +d.mrp, price = +d.price;
  if (price > mrp) { toast('Selling price cannot be more than the MRP', 'warn'); return true; }
  const mode = form.dataset.mode, old = form.dataset.id ? allProducts().find((p) => p.id === form.dataset.id) : null;
  const fields = { name: d.name.trim(), brand: d.brand.trim() || 'Generic', cat: d.cat, form: d.form, pack: d.pack.trim(), mrp, price, rx: d.rx, image: pickedImage(d, 'image', old?.image) };
  if (old) upsertProduct({ id: old.id, ...fields, ...(isBuiltInMed(old.id) && !old.status ? { status: 'active' } : {}) });
  else if (mode === 'shop') upsertProduct({ id: uid('P'), ...fields, status: 'pending', shops: [S().partner.id], addedBy: S().partner.id, createdAt: now() });
  else upsertProduct({ id: uid('P'), ...fields, status: 'active', addedBy: 'admin', createdAt: now() });
  closeModal();
  toast(old ? 'Medicine updated' : mode === 'shop' ? 'Submitted — it goes live once Beekey approves it' : `${fields.name} added to the catalogue`);
  render();
  return true;
}

// live filter for the product lists
document.addEventListener('input', (e) => {
  if (e.target.id !== 'prod-q') return;
  const q = e.target.value.trim().toLowerCase();
  document.querySelectorAll('.prod-row').forEach((r) => { r.hidden = !!q && !r.dataset.name.includes(q); });
});
