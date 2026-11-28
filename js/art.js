// Illustration compositions on soft pastel backgrounds — one consistent style for banners,
// service cards, category tiles, specialities and lab tests (product photos stay real photos).

import { medArt } from './icons.js';
import { specArt, labArt } from './icons-care.js';

const M = (form, tint) => ({ form, tint });

/* category → representative product illustration + pastel background */
const CAT = {
  all: [M('capsule', 'blue'), '#e8f0ff'], fever: [M('tablet', 'coral'), '#ffe9e2'], cold: [M('syrup', 'honey'), '#fff1d9'],
  diabetes: [M('strips', 'rose'), '#ffe6ee'], heart: [M('bp', 'blue'), '#e2efff'], stomach: [M('gel', 'teal'), '#dff6ef'],
  vitamins: [M('softgel', 'honey'), '#fff6d2'], skin: [M('cream', 'rose'), '#f6e8ff'], devices: [M('thermometer', 'honey'), '#e3f4f8'],
};
export const catTint = (id) => (CAT[id] || CAT.all)[1];
export const catArt = (id, size = 64) => medArt((CAT[id] || CAT.all)[0], size, 'cat-art');

const PASTELS = ['#e3efff', '#ffe9e2', '#e0f6ee', '#f3e8ff', '#fff3d6', '#ffe5ee', '#e2f4f8', '#eef0ff', '#fdebd8', '#e6f7e1'];
export const pastel = (i) => PASTELS[i % PASTELS.length];
const LAB_TINT = { blood: '#ffe5e8', diabetes: '#ffeedd', thyroid: '#ddf5f1', fullbody: '#fff4d4', heart: '#e8eefc', vitamins: '#fff6d2', liver: '#ffe9e0', imaging: '#e6ecf5' };
export const labTint = (id) => LAB_TINT[id] || '#eef2ff';

/** 2–3 illustrations arranged for a banner / service card. */
const COMPOSE = {
  meds: () => [medArt(M('tablet', 'coral'), 150), medArt(M('syrup', 'honey'), 120), medArt(M('capsule', 'blue'), 96)],
  doctor: () => [specArt('general', 150), specArt('cardiology', 104), specArt('pediatrics', 88)],
  lab: () => [labArt('blood', 150), labArt('fullbody', 112), labArt('thyroid', 90)],
  vitamins: () => [medArt(M('softgel', 'honey'), 150), labArt('vitamins', 116), medArt(M('jar', 'coral'), 92)],
  cold: () => [medArt(M('syrup', 'blue'), 150), specArt('ent', 112), medArt(M('tablet', 'blue'), 92)],
  rx: () => [labArt('fullbody', 150), medArt(M('tablet', 'coral'), 112), medArt(M('capsule', 'teal'), 90)],
  kids: () => [specArt('pediatrics', 150), medArt(M('syrup', 'rose'), 110), medArt(M('thermometer', 'honey'), 92)],
  fullbody: () => [labArt('fullbody', 150), labArt('heart', 112), labArt('blood', 92)],
  diabetes: () => [labArt('diabetes', 150), medArt(M('strips', 'rose'), 116), specArt('diabetology', 92)],
};
export const ART_KEYS = Object.keys(COMPOSE);
export const composition = (key) => `<span class="art-stack">${(COMPOSE[key] || COMPOSE.meds)().map((s, i) => `<span class="as-${i}">${s}</span>`).join('')}</span>`;

/* ───────── bright real photos (assets/photos/v2, Unsplash License — see v2/credits.json) ───────── */
const V2 = 'assets/photos/v2/';
const LAB_V2 = new Set(['blood', 'diabetes', 'heart', 'fullbody']);
const img = (src, alt, eager = false) => `<img src="${src}" alt="${String(alt).replace(/"/g, '&quot;')}" ${eager ? '' : 'loading="lazy"'} decoding="async" />`;
export const catPhoto = (id, alt) => img(`${V2}cat-${id}.webp`, alt);
export const svcPhoto = (key, alt) => img(`${V2}svc-${key}.webp`, alt, true);
export const labPhoto = (id, alt) => img(LAB_V2.has(id) ? `${V2}lab-${id}.webp` : `assets/photos/lab-${id}.webp`, alt);
