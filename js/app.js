// Router and boot. Hash routing keeps the whole thing deployable as static
// files with no server rewrite rules.

import { buildPopulation } from './generator.js';
import { buildIndex, search } from './search.js';
import { tally } from './claims.js';
import { header, footer, searchHref, plural } from './ui.js';
import { searchView, idleBody, resultsBody, emptyBody, countText, missingView, brokenView,
         pricingView, aboutView, PAGE_SIZE } from './views.js';
import { reportView, mountReport } from './report.js';

const HOUSEHOLDS = 850;
const SEED = 20260902;

const t0 = performance.now();
const { people, byId } = buildPopulation(SEED, HOUSEHOLDS);
const buildMs = Math.round(performance.now() - t0);
const index = buildIndex(people, p => tally(p, byId));

const stats = {
  people: people.length,
  households: HOUSEHOLDS,
  cities: new Set(people.map(p => `${p.city}|${p.state}`)).size,
  states: new Set(people.map(p => p.state)).size,
  relations: people.reduce((n, p) => n + p.relatives.length, 0),
  assocs: people.reduce((n, p) => n + p.associates.length, 0),
  ms: buildMs
};

const app = document.getElementById('app');
const chrome = document.getElementById('chrome');
const foot = document.getElementById('foot');

/* ---------- theme ---------- */

const THEME_KEY = 'traceline.theme';
try {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) document.documentElement.dataset.theme = saved;
} catch { /* storage unavailable: follow the system */ }

function toggleTheme() {
  const el = document.documentElement;
  const now = el.dataset.theme
    || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  el.dataset.theme = now === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(THEME_KEY, el.dataset.theme); } catch { /* ignore */ }
}

/* ---------- history ---------- */

// Each history entry remembers where it was scrolled to and how many results
// were open, so Back returns to the same view.
history.scrollRestoration = 'manual';
const entry = () => history.state || {};
const remember = (patch, hash = location.hash || '#/') =>
  history.replaceState({ ...entry(), ...patch }, '', hash);

let scrollTimer;
window.addEventListener('scroll', () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => remember({ y: window.scrollY }), 120);
}, { passive: true });

/* ---------- routes ---------- */

let unmount = null;
let lastSearch = '';     // the search a report was opened from

function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const at = raw.indexOf('?');
  const path = at < 0 ? raw : raw.slice(0, at);
  return { seg: path.split('/').filter(Boolean), params: new URLSearchParams(at < 0 ? '' : raw.slice(at + 1)) };
}

function show(active, title, html) {
  document.title = `${title} | Traceline, a fake people-search site`;
  chrome.innerHTML = header(active);
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);
  app.innerHTML = html;
  foot.innerHTML = footer();
}

function showSearch(params) {
  show(null, 'Search', searchView());
  const input = document.getElementById('q');
  const clear = document.getElementById('clear');
  const results = document.getElementById('results');
  const count = document.getElementById('count');
  let cleared = '';
  let shown = entry().shown || PAGE_SIZE;
  let found;

  const paint = () => {
    const q = input.value.trim();
    clear.hidden = !input.value;
    found = search(index, q);
    lastSearch = found.matches.length ? q : '';
    results.innerHTML = !q ? idleBody(cleared)
      : found.matches.length ? resultsBody(found, shown, byId) : emptyBody(index, q);
    count.textContent = countText(found.matches.length, q, people.length);
  };

  input.value = params.get('q') || '';
  input.addEventListener('input', () => {
    shown = PAGE_SIZE;
    paint();
    const q = input.value.trim();
    remember({ shown, y: 0 }, q ? searchHref(q) : '#/');
  });
  clear.addEventListener('click', () => {
    cleared = input.value.trim();
    input.value = '';
    shown = PAGE_SIZE;
    paint();
    remember({ shown, y: 0 }, '#/');
    input.focus();
  });
  results.addEventListener('click', e => {
    if (!e.target.closest('[data-more]')) return;
    const from = shown;
    shown += PAGE_SIZE * 2;
    paint();
    remember({ shown });
    results.querySelectorAll('.person')[from]?.focus({ preventScroll: true });
  });
  paint();
  // Skip the focus on touch screens, where it would raise the keyboard.
  if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
}

function showReport(id, params) {
  const p = byId.get(id);
  if (!p) {
    show(null, 'No such person', missingView(id, people[people.length - 1].id));
    return;
  }
  const sameName = index.names.get(p.displayName);
  const from = search(index, lastSearch);
  const back = from.matches.includes(p) || from.loose.includes(p)
    ? { href: searchHref(lastSearch), label: `Back to ${plural(from.matches.length, 'match', 'matches')} for ${lastSearch}` }
    : { href: '#/', label: 'Search for someone else' };
  show(null, p.displayName, reportView(p, byId, { sameName, back }));
  const claim = params.get('claim');
  unmount = mountReport(app, p, byId,
    { source: params.get('source') || undefined, claim: claim === null ? undefined : Number(claim) },
    pick => remember({}, `#/report/${id}${!pick ? '' : pick.source ? `?source=${pick.source}` : `?claim=${pick.claim}`}`));
}

function route() {
  const { seg, params } = parseRoute();
  if (seg[0] === 'report') return showReport(seg[1] || '', params);
  if (seg[0] === 'pricing') return show('pricing', 'How this genre charges', pricingView());
  if (seg[0] === 'about') return show('about', 'How it works', aboutView(stats));
  if (seg[0] === 'results') {
    // Links from before search was one box.
    const q = ['first', 'last', 'q', 'city', 'state'].map(k => params.get(k)).filter(Boolean).join(' ');
    remember({}, q ? searchHref(q) : '#/');
    return showSearch(new URLSearchParams({ q }));
  }
  showSearch(params);
}

let booted = false;
function render() {
  clearTimeout(scrollTimer);
  if (unmount) { unmount(); unmount = null; }
  try {
    route();
  } catch (err) {
    console.error(err);
    show(null, 'Something went wrong', brokenView());
  }
  window.scrollTo(0, entry().y || 0);
  // Tell screen readers the page changed. The search box takes focus itself.
  if (booted && !document.getElementById('q')) {
    const h = app.querySelector('h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  booted = true;
}

document.addEventListener('click', e => {
  // Save the position before leaving, in case the timer has not fired yet.
  if (e.target.closest('a, [data-random]')) {
    clearTimeout(scrollTimer);
    remember({ y: window.scrollY });
  }
  if (e.target.closest('[data-random]'))
    location.hash = `#/report/${people[Math.floor(Math.random() * people.length)].id}`;
  if (e.target.closest('[data-reload]')) location.reload();
});

window.addEventListener('hashchange', render);
render();

// Handy when poking at the dataset from the console.
window.traceline = { people, byId, index, stats, search: q => search(index, q) };
