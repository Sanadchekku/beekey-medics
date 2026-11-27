// Smart search: the box's hint text cycles through examples ("Search for Paracetamol…"),
// suggestions appear as you type, and a 🔍 icon shows in the header once the main search box
// has scrolled out of view (tapping it opens a search sheet).

import { MEDICINES, SPECIALTIES, DOCTORS, TESTS, TEST_CATEGORIES, MED_CATEGORIES } from './data.js';
import { esc, openModal } from './app.js';

const WORDS = {
  all: ['Paracetamol', 'a dermatologist', 'Thyroid test', 'Vitamin D3', 'a child specialist', 'Full body checkup', 'Cough syrup'],
  medicines: ['Paracetamol', 'Vitamin C', 'Cough syrup', 'Glucometer', 'Antacid', 'Moisturiser'],
  doctors: ['General physician', 'Dermatologist', 'Paediatrician', 'Cardiologist', 'Dr. Anjali'],
  labs: ['Full body checkup', 'Thyroid profile', 'HbA1c', 'Vitamin D', 'Lipid profile', 'CBC'],
};

/** The search box. `main` marks the page's primary search (drives the header icon). */
export function smartSearch({ scope = 'all', main = true, cls = '' } = {}) {
  const w = WORDS[scope] || WORDS.all;
  return `<form class="smart-search ${main ? 'main-search' : ''} ${cls}" data-form="search" data-scope="${scope}" role="search">
    <span class="ss-ic" aria-hidden="true">🔍</span>
    <label class="ss-field"><input name="q" placeholder=" " autocomplete="off" enterkeyhint="search" aria-label="Search medicines, doctors and lab tests" />
      <span class="ss-ph" aria-hidden="true">Search for <span class="ss-word" data-words="${esc(w.join('|'))}"><b>${esc(w[0])}</b></span></span></label>
    <button class="btn btn-primary ss-btn">Search</button>
    <div class="ss-suggest" role="listbox" hidden></div>
  </form>`;
}

// Rotate the example word in every search box (slide-up animation in CSS).
let wordTick = 0;
setInterval(() => {
  wordTick++;
  document.querySelectorAll('.ss-word').forEach((el) => {
    const list = el.dataset.words.split('|');
    const b = document.createElement('b');
    b.textContent = list[wordTick % list.length];
    el.replaceChildren(b);
  });
}, 2600);

/* ───────── suggestions ───────── */
function suggestions(q, scope) {
  q = q.trim().toLowerCase();
  if (q.length < 2) return [];
  const has = (s) => s.toLowerCase().includes(q);
  const out = [];
  if (scope === 'all' || scope === 'medicines') {
    MED_CATEGORIES.filter((c) => c.id !== 'all' && has(c.name)).forEach((c) => out.push(['💊', c.name, 'Medicines', `#/medicines/${c.id}`]));
    MEDICINES.filter((m) => has(m.name) || has(m.brand)).forEach((m) => out.push(['💊', m.name, `₹${m.price}`, `#/medicine/${m.id}`]));
  }
  if (scope === 'all' || scope === 'doctors') {
    SPECIALTIES.filter((s) => has(s.name)).forEach((s) => out.push(['🩺', s.name, 'Speciality', `#/doctors/${s.id}`]));
    DOCTORS.filter((d) => has(d.name)).forEach((d) => out.push(['👩‍⚕️', d.name, 'Doctor', `#/doctor/${d.id}`]));
  }
  if (scope === 'all' || scope === 'labs') {
    TEST_CATEGORIES.filter((c) => has(c.name)).forEach((c) => out.push(['🧪', c.name, 'Lab tests', `#/labs/${c.id}`]));
    TESTS.filter((t) => has(t.name)).forEach((t) => out.push(['🧪', t.name, 'Lab test', `#/test/${t.id}`]));
  }
  return out.slice(0, 7);
}
const mark = (text, q) => { const i = text.toLowerCase().indexOf(q.trim().toLowerCase()); return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + q.trim().length))}</mark>${esc(text.slice(i + q.trim().length))}`; };

document.addEventListener('input', (e) => {
  const form = e.target.closest?.('.smart-search');
  if (!form || e.target.name !== 'q') return;
  const box = form.querySelector('.ss-suggest'), q = e.target.value;
  const list = suggestions(q, form.dataset.scope);
  box.hidden = !q.trim();
  box.innerHTML = list.length
    ? list.map(([ic, name, tag, href]) => `<a role="option" href="${href}"><span>${ic}</span><span class="ss-name">${mark(name, q)}</span><small>${esc(tag)}</small></a>`).join('') + `<button class="ss-all">See all results for “${esc(q.trim())}” →</button>`
    : `<p class="muted small">No match yet — press Search to look everywhere.</p>`;
});
document.addEventListener('focusout', (e) => {
  const form = e.target.closest?.('.smart-search');
  if (form) setTimeout(() => { if (!form.contains(document.activeElement)) form.querySelector('.ss-suggest').hidden = true; }, 180);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && e.target.closest?.('.smart-search')) e.target.closest('.smart-search').querySelector('.ss-suggest').hidden = true;
});

/* ───────── header search icon ───────── */
let watcher = null;
/** Call after each render: shows the header 🔍 only while the page's main search box is off screen. */
export function watchMainSearch() {
  watcher?.disconnect();
  const box = document.querySelector('#main .main-search');
  const set = (show) => document.body.classList.toggle('show-top-search', show);
  if (!box || !('IntersectionObserver' in window)) return set(!box);
  set(false);
  watcher = new IntersectionObserver(([en]) => set(!en.isIntersecting), { rootMargin: '-70px 0px 0px 0px' });
  watcher.observe(box);
}

export const searchActions = {
  'search-open': () => {
    openModal(`<div class="search-sheet"><h2>Search</h2>${smartSearch({ main: false, cls: 'in-sheet' })}
      <p class="muted small">Popular</p>
      <div class="chips">${[['Paracetamol', '#/medicine/m1'], ['Full body checkup', '#/labs/fullbody'], ['General physician', '#/doctors/general'], ['Thyroid', '#/labs/thyroid'], ['Vitamins', '#/medicines/vitamins']].map(([l, h]) => `<a class="chip" href="${h}" data-act="close-modal">${l}</a>`).join('')}</div></div>`, 'modal-search');
    setTimeout(() => document.querySelector('#modal .smart-search input')?.focus(), 60);
  },
};

// Picking a suggestion inside the search sheet closes the sheet.
document.addEventListener('click', (e) => { if (e.target.closest?.('#modal .ss-suggest a')) document.getElementById('modal')?.close(); });
