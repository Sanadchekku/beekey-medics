// Banner sliders (offers, announcements, health info) on Home, Medicines, Doctors and Lab tests.
// Admins add, edit, hide, reorder and delete banners in Admin → Banners, with an image upload.
// Banners live in the store (`banners`) and sync to the database like everything else.

import { store, uid, now } from './store.js';
import { esc, S, openModal, closeModal, toast, render } from './app.js';
import { composition, ART_KEYS } from './art.js';

export const BANNER_PAGES = [['home', 'Home'], ['medicines', 'Medicines'], ['doctors', 'Doctors'], ['labs', 'Lab tests']];
/** Image per screen size. `image` (large screens) is the main one; the others fall back to it.
 *  Shapes match how the slider is drawn at that size. */
export const SIZES = [
  { key: 'image', label: 'Large screen', hint: 'Monitors 1440 px+', media: '(min-width: 1440px)', w: 1920, h: 480 },
  { key: 'laptop', label: 'Laptop', hint: '1024 – 1439 px', media: '(min-width: 1024px) and (max-width: 1439px)', w: 1440, h: 480 },
  { key: 'tablet', label: 'Tablet / iPad', hint: '761 – 1023 px', media: '(min-width: 761px) and (max-width: 1023px)', w: 1200, h: 600 },
  { key: 'mobile', label: 'Mobile', hint: 'Phones · square', media: '(max-width: 760px)', w: 1080, h: 1080 },
];
const sizeOf = (s) => ({ w: s.w, h: s.h });
const imgFor = (b, key) => (key === 'image' ? b.image : b.images?.[key]) || '';
/** Picks the closest uploaded image for a screen size (mobile → tablet → laptop → large). */
const ORDER = ['mobile', 'tablet', 'laptop', 'image'];
const bestFor = (b, key) => ORDER.slice(ORDER.indexOf(key)).map((k) => imgFor(b, k)).find(Boolean) || '';

/** The image used when nothing more specific fits: largest one uploaded. */
const mainOf = (b) => b.image || b.images?.laptop || b.images?.tablet || b.images?.mobile || '';

function pictureHTML(b, lazy) {
  const main = mainOf(b);
  const srcs = SIZES.filter((s) => s.key !== 'image').map((s) => [s, bestFor(b, s.key)]).filter(([, src]) => src && src !== main)
    .map(([s, src]) => `<source media="${s.media}" srcset="${esc(src)}" />`).join('');
  return `<picture>${srcs}<img src="${esc(main)}" alt="" ${lazy ? 'loading="lazy"' : ''} decoding="async" /></picture>`;
}
const hasImage = (b) => !!(b.image || SIZES.some((s) => imgFor(b, s.key)));

const TONES = [['blue', 'Blue'], ['green', 'Green'], ['orange', 'Orange'], ['plum', 'Plum']];

/** Built-in starter banners: bright real photos (assets/photos/v2). Admins can edit, replace or delete them. */
const P = (k) => `assets/photos/v2/banner-${k}.webp`;
const DEFAULTS = [
  ['home', 'Medicines at your door', 'From the nearest partner pharmacy · free delivery above ₹299', 'Order now', '#/medicines', 'meds', 'orange'],
  ['home', 'Consult a doctor online', 'Video consultation on Google Meet · prescription in minutes', 'Find a doctor', '#/doctors', 'doctor', 'green'],
  ['home', 'Lab tests at home', 'Compare lab prices · free home sample collection', 'Book a test', '#/labs', 'lab', 'plum'],
  ['medicines', 'Flat 15% off on vitamins', 'Daily immunity & energy essentials', 'Shop vitamins', '#/medicines/vitamins', 'vitamins', 'orange'],
  ['medicines', 'Cold & cough relief', 'Delivered fast from a pharmacy near you', 'Shop now', '#/medicines/cold', 'cold', 'blue'],
  ['medicines', 'Upload your prescription', 'We send it to the nearest pharmacy for you', 'Upload', '#/', 'rx', 'green'],
  ['doctors', 'Top specialists, online', 'Verified doctors · consult from home', 'Book now', '#/doctors/general', 'videocall', 'green'],
  ['doctors', 'Child health experts', 'Paediatric consultations by video', 'Consult', '#/doctors/pediatrics', 'kids', 'blue'],
  ['labs', 'Full body checkup', '60+ parameters · home sample collection', 'Book now', '#/labs/fullbody', 'fullbody', 'plum'],
  ['labs', 'Diabetes care tests', 'HbA1c, fasting sugar & more at the best price', 'View tests', '#/labs/diabetes', 'diabetes', 'orange'],
  ['home', 'Care for the whole family', 'Book doctors & lab tests for parents and kids from one account', 'Add family', '#/profile', 'family', 'orange'],
].map(([page, title, text, cta, link, pic, tone], i) => ({ id: `bn-${page}-${i + 1}`, page, title, text, cta, link, image: P(pic), art: '', tone, status: 'active', order: i, createdAt: '2026-11-27T00:00:00.000Z' }));
// Images the earlier starter banners used — upgraded to the new photos unless an admin changed them.
const OLD_PHOTOS = new Set(['home-medicines', 'home-doctor', 'home-lab', 'med-vitamins', 'med-cold', 'med-all', 'spec-general', 'spec-pediatrics', 'lab-fullbody', 'lab-diabetes'].map((k) => `assets/photos/${k}.webp`));

/** Adds the starter banners (first run or newly added ones) and upgrades untouched old starter banners. */
export function ensureBanners() {
  const list = store.get().banners || []; // runs at start-up, before app.js helpers exist
  if (!list.length) return store.set({ banners: DEFAULTS });
  const defaults = new Map(DEFAULTS.map((d) => [d.id, d]));
  let changed = false;
  const next = list.map((b) => {
    const d = defaults.get(b.id);
    if (d && (OLD_PHOTOS.has(b.image) || (!b.image && b.art))) { changed = true; return { ...b, image: d.image, art: '', tone: d.tone }; }
    return b;
  });
  for (const d of DEFAULTS) if (!list.some((b) => b.id === d.id)) { next.push(d); changed = true; } // e.g. the family banner
  if (changed) store.set({ banners: next });
}

const live = (page) => (S().banners || []).filter((b) => b.page === page && b.status === 'active').sort((a, b) => a.order - b.order);

/* ───────── slider ───────── */
export function bannerSlider(page, cls = '') {
  const list = live(page);
  if (!list.length) return '';
  return `<div class="bslider ${cls}" data-slider aria-roledescription="carousel" aria-label="Offers and updates">
    <div class="bs-track">${list.map((b, i) => `
      <a class="bs-slide tone-${esc(b.tone || 'blue')} ${b.title ? '' : 'image-only'} ${!hasImage(b) && b.art ? 'has-art' : ''}" href="${esc(b.link || '#/')}" aria-label="${esc(b.title || 'Banner')} (${i + 1} of ${list.length})">
        ${hasImage(b) ? pictureHTML(b, i > 0) : b.art ? `<span class="bs-art" aria-hidden="true">${composition(b.art)}</span>` : ''}
        ${b.title ? `<span class="bs-text"><b>${esc(b.title)}</b>${b.text ? `<span>${esc(b.text)}</span>` : ''}${b.cta ? `<em>${esc(b.cta)} →</em>` : ''}</span>` : ''}
      </a>`).join('')}</div>
    ${list.length > 1 ? `<div class="bs-dots">${list.map((_, i) => `<button type="button" class="${i ? '' : 'on'}" data-bs-go="${i}" aria-label="Show banner ${i + 1}"></button>`).join('')}</div>` : ''}
  </div>`;
}

const slideTo = (slider, i) => {
  const track = slider.querySelector('.bs-track'), slides = track.children;
  if (!slides.length) return;
  const k = (i + slides.length) % slides.length;
  track.scrollTo({ left: slides[k].offsetLeft - track.offsetLeft, behavior: 'smooth' });
};
/** Index of the slide in view (slides can be narrower than the track on phones, with the next one peeking in). */
const current = (track) => {
  const first = track.children[0], second = track.children[1];
  const step = second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
  return Math.round(track.scrollLeft / Math.max(1, step));
};

/** Wires up dots and swipe tracking after each render. */
export function mountSliders(root = document) {
  root.querySelectorAll('[data-slider]').forEach((s) => {
    if (s.dataset.ready) return;
    s.dataset.ready = '1';
    const track = s.querySelector('.bs-track');
    let raf = 0;
    track.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => s.querySelectorAll('.bs-dots button').forEach((d, k) => d.classList.toggle('on', k === current(track))));
    }, { passive: true });
    s.addEventListener('pointerdown', () => { s.dataset.pausedUntil = Date.now() + 8000; });
    s.addEventListener('click', (e) => { const d = e.target.closest('[data-bs-go]'); if (d) { e.preventDefault(); s.dataset.pausedUntil = Date.now() + 8000; slideTo(s, +d.dataset.bsGo); } });
  });
}
// Auto-advance every 5 s (pauses while hovered or just after a swipe).
setInterval(() => {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('[data-slider]').forEach((s) => {
    if (s.matches(':hover') || Date.now() < +(s.dataset.pausedUntil || 0)) return;
    const track = s.querySelector('.bs-track');
    if (track.children.length > 1) slideTo(s, current(track) + 1);
  });
}, 5000);

/* ───────── admin: manage banners ───────── */
const astate = { page: 'home' };
let editing = null; // banner being edited, with uploads not saved yet

export function bannerAdmin() {
  const all = (S().banners || []).filter((b) => b.status !== 'deleted');
  const list = all.filter((b) => b.page === astate.page).sort((a, b) => a.order - b.order);
  return `
    <div class="admin-tools">
      <div class="chips">${BANNER_PAGES.map(([id, label]) => `<button class="chip ${astate.page === id ? 'on' : ''}" data-act="bn-page" data-id="${id}">${label} <small>${all.filter((b) => b.page === id && b.status === 'active').length}</small></button>`).join('')}</div>
      <button class="btn btn-primary" data-act="bn-edit" data-id="new">＋ Add banner</button>
    </div>
    <p class="muted small">Banners show as a swipeable slider at the top of the ${esc(BANNER_PAGES.find(([id]) => id === astate.page)[1])} page. Upload a separate image for large screens, laptops, tablets and phones (phones use a square image) — any size you skip uses the next bigger one. Changes go live on every phone instantly.</p>
    <div class="banner-admin">${list.length ? list.map((b, i) => `
      <div class="ba-row card ${b.status !== 'active' ? 'off' : ''}">
        <div class="ba-thumb tone-${esc(b.tone || 'blue')}">${hasImage(b) ? `<span class="t-big"><img src="${esc(mainOf(b))}" alt="" loading="lazy" /></span><span class="t-sq" title="Mobile"><img src="${esc(bestFor(b, 'mobile'))}" alt="" loading="lazy" /></span>` : b.art ? `<span class="t-big"><span class="bs-art">${composition(b.art)}</span></span>` : ''}</div>
        <div class="ba-info"><b>${esc(b.title || '(image only)')}</b><p class="muted small">${esc(b.text || '')}</p><p class="small">🔗 ${esc(b.link || '—')} · ${b.status === 'active' ? '<span class="status s-completed">Live</span>' : '<span class="status s-placed">Hidden</span>'}</p></div>
        <div class="ba-actions">
          <button class="btn btn-sm btn-ghost" data-act="bn-move" data-id="${b.id}:-1" ${i ? '' : 'disabled'} aria-label="Move up">↑</button>
          <button class="btn btn-sm btn-ghost" data-act="bn-move" data-id="${b.id}:1" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button>
          <button class="btn btn-sm btn-ghost" data-act="bn-edit" data-id="${b.id}">Edit</button>
          <button class="btn btn-sm btn-ghost" data-act="bn-toggle" data-id="${b.id}">${b.status === 'active' ? 'Hide' : 'Show'}</button>
          <button class="btn btn-sm btn-ghost danger" data-act="bn-del" data-id="${b.id}">Delete</button>
        </div>
      </div>`).join('') : '<p class="muted center">No banners on this page yet — add one.</p>'}</div>`;
}

function sizeCard(s, b, page) {
  const { w, h } = sizeOf(s);
  const own = b ? imgFor(b, s.key) : '';
  const fb = !own && b ? bestFor(b, s.key) || mainOf(b) : '';
  return `<div class="bn-size" data-size="${s.key}">
    <b>${s.label}</b><small>${s.hint} · ${w} × ${h} px</small>
    <div class="bn-prev ${own ? '' : 'fallback'}" style="aspect-ratio:${w} / ${h}">${own || fb ? `<img src="${esc(own || fb)}" alt="" />` : ''}${own ? '' : `<i>${fb ? 'Using another size' : 'No image'}</i>`}</div>
    <div class="bn-btns"><label class="btn btn-sm btn-ghost">${own ? 'Replace' : 'Upload'}<input type="file" accept="image/*" data-bn-file="${s.key}" /></label>${own ? `<button type="button" class="btn btn-sm btn-ghost danger" data-bn-clear="${s.key}">Remove</button>` : ''}</div>
  </div>`;
}
function editModal(b) {
  editing = b ? { ...b, images: { ...(b.images || {}) } } : { page: astate.page, images: {} };
  openModal(`
    <div class="modal-hero"><span class="role-icon">🖼️</span><div><h2>${b ? 'Edit banner' : 'New banner'}</h2><p class="muted">Offers, announcements or health tips</p></div></div>
    <form class="modal-body" data-form="banner" data-id="${b ? esc(b.id) : ''}">
      <label class="field"><span>Show on page</span><select name="page" id="bn-page">${BANNER_PAGES.map(([id, l]) => `<option value="${id}" ${(b?.page || astate.page) === id ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="field"><span>Banner images <small class="muted">(crop is automatic — keep the key content in the centre)</small></span></div>
      <div class="bn-sizes" id="bn-sizes">${SIZES.map((s) => sizeCard(s, editing, editing.page)).join('')}</div>
      <label class="field"><span>Title <small class="muted">(leave empty if the image already has text)</small></span><input name="title" maxlength="60" value="${esc(b?.title || '')}" placeholder="e.g. Flat 20% off on diabetes care" /></label>
      <label class="field"><span>Subtitle</span><input name="text" maxlength="90" value="${esc(b?.text || '')}" placeholder="e.g. On all orders above ₹499 this week" /></label>
      <div class="loc-fields">
        <label class="field"><span>Button text</span><input name="cta" maxlength="20" value="${esc(b?.cta || '')}" placeholder="Shop now" /></label>
        <label class="field"><span>Illustration <small class="muted">(if no image)</small></span><select name="art"><option value="">None</option>${ART_KEYS.map((k) => `<option value="${k}" ${(b?.art || '') === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <label class="field"><span>Colour</span><select name="tone">${TONES.map(([id, l]) => `<option value="${id}" ${(b?.tone || 'blue') === id ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Opens</span><select name="link">${LINKS.map(([v, l]) => `<option value="${v}" ${(b?.link || '#/medicines') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <button class="btn btn-primary btn-block">${b ? 'Save banner' : 'Publish banner'}</button>
    </form>`, 'modal-login');
}
const LINKS = [['#/', 'Home'], ['#/medicines', 'Medicines'], ['#/medicines/fever', 'Medicines · Fever'], ['#/medicines/cold', 'Medicines · Cold & cough'], ['#/medicines/vitamins', 'Medicines · Vitamins'], ['#/medicines/diabetes', 'Medicines · Diabetes'], ['#/medicines/skin', 'Medicines · Skin'], ['#/doctors', 'Doctors'], ['#/doctors/general', 'Doctors · General physician'], ['#/doctors/pediatrics', 'Doctors · Paediatrics'], ['#/doctors/dermatology', 'Doctors · Skin'], ['#/labs', 'Lab tests'], ['#/labs/fullbody', 'Lab tests · Full body'], ['#/labs/diabetes', 'Lab tests · Diabetes'], ['#/labs/thyroid', 'Lab tests · Thyroid'], ['#/legal/refunds', 'Refund policy']];

/** Centre-crops an upload to the slot's shape and shrinks it so it loads fast (WebP, JPEG fallback). */
function cropImage(file, w, h) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const ratio = w / h;
      let sw = img.width, sh = img.width / ratio;
      if (sh > img.height) { sh = img.height; sw = img.height * ratio; }
      const k = Math.min(1, w / sw);
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(sw * k), height: Math.round(sh * k) });
      c.getContext('2d').drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      const webp = c.toDataURL('image/webp', 0.8);
      res(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => rej(new Error('Not an image'));
    img.src = URL.createObjectURL(file);
  });
}
const redrawSizes = () => {
  const box = document.getElementById('bn-sizes');
  if (box) box.innerHTML = SIZES.map((s) => sizeCard(s, editing, editing.page)).join('');
};
const setSlot = (key, val) => { if (key === 'image') editing.image = val; else editing.images[key] = val; };
document.addEventListener('change', async (e) => {
  if (e.target.id === 'bn-page' && editing) { editing.page = e.target.value; return redrawSizes(); }
  const key = e.target.dataset?.bnFile;
  if (!key || !e.target.files[0] || !editing) return;
  const { w, h } = sizeOf(SIZES.find((s) => s.key === key));
  try { setSlot(key, await cropImage(e.target.files[0], w, h)); redrawSizes(); } catch { toast('Please choose a JPG, PNG or WebP image', 'warn'); }
});
document.addEventListener('click', (e) => {
  const key = e.target.closest?.('[data-bn-clear]')?.dataset.bnClear;
  if (!key || !editing) return;
  e.preventDefault(); setSlot(key, ''); redrawSizes();
});

const setBanners = (fn) => store.set(({ banners }) => ({ banners: fn([...(banners || [])]) }));

export const bannerActions = {
  'bn-page': ({ id }) => { astate.page = id; render(); },
  'bn-edit': ({ id }) => editModal(id === 'new' ? null : S().banners.find((b) => b.id === id)),
  'bn-toggle': ({ id }) => { setBanners((l) => l.map((b) => (b.id === id ? { ...b, status: b.status === 'active' ? 'hidden' : 'active' } : b))); render(); },
  'bn-del': ({ id }) => {
    if (!confirm('Delete this banner?')) return;
    setBanners((l) => l.map((b) => (b.id === id ? { ...b, status: 'deleted' } : b)));
    toast('Banner deleted', 'warn'); render();
  },
  'bn-move': ({ id }) => {
    const [bid, dir] = id.split(':');
    const b0 = S().banners.find((b) => b.id === bid);
    const list = S().banners.filter((b) => b.page === b0.page && b.status !== 'deleted').sort((a, b) => a.order - b.order);
    const i = list.findIndex((b) => b.id === bid), j = i + +dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const order = new Map(list.map((b, k) => [b.id, k]));
    setBanners((l) => l.map((b) => (order.has(b.id) ? { ...b, order: order.get(b.id) } : b)));
    render();
  },
};

/** Handles the banner form. Returns true if it was the banner form. */
export function handleBannerSubmit(form) {
  if (form.dataset.form !== 'banner') return false;
  const d = Object.fromEntries(new FormData(form));
  const id = form.dataset.id;
  const old = id ? S().banners.find((b) => b.id === id) : null;
  const image = editing?.image || '';
  const images = Object.fromEntries(Object.entries(editing?.images || {}).filter(([, v]) => v));
  if (!image && !Object.keys(images).length && !d.title.trim() && !d.art) { toast('Add an image, an illustration or a title', 'warn'); return true; }
  const fields = { page: d.page, title: d.title.trim(), text: d.text.trim(), cta: d.cta.trim(), tone: d.tone, link: d.link, image, images, art: d.art || '' };
  if (old) setBanners((l) => l.map((b) => (b.id === id ? { ...b, ...fields } : b)));
  else {
    const order = Math.max(-1, ...S().banners.filter((b) => b.page === d.page).map((b) => b.order)) + 1;
    setBanners((l) => [...l, { id: uid('BN'), ...fields, status: 'active', order, createdAt: now() }]);
  }
  editing = null; astate.page = d.page;
  closeModal(); toast(old ? 'Banner updated' : 'Banner published — live on every phone'); render();
  return true;
}
