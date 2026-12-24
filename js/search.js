// One-box search over the invented people.
//
// The query is split into words, and every word has to match something about a
// person: a name, a city or a state, now or at an earlier address. At ~2,300
// people a linear scan is far below the frame budget, so it runs per keystroke.

const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const words = s => norm(s).split(' ').filter(Boolean);

export const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas',
  KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts',
  MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico',
  NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma',
  OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'
};

const placeWords = (city, state) =>
  [...words(city), state.toLowerCase(), ...words(STATE_NAMES[state])];

export function buildIndex(people, tallyOf) {
  const rows = people.map(p => {
    const { solid, total } = tallyOf(p);
    return {
      p,
      share: solid / total,
      first: words(p.first), last: words(p.last), middle: words(p.middle),
      alias: p.aliases.flatMap(words),
      here: placeWords(p.city, p.state),
      before: p.addresses.slice(1).flatMap(a => placeWords(a.city, a.state))
    };
  });
  const names = new Map();
  for (const p of people) names.set(p.displayName, (names.get(p.displayName) || 0) + 1);
  return { rows, names };
}

// Points for an exact word and for the start of one, best field first.
const FIELDS = [
  ['last', 100, 55], ['first', 80, 45], ['alias', 35, 25],
  ['here', 30, 15], ['middle', 20, 10], ['before', 8, 4]
];

/**
 * Best match for one word in one row: { score, kind }. Kinds are the ways a
 * word can be meant: 'name', 'place', or null for everything looser.
 */
function matchWord(row, w) {
  let score = 0, kind = null;
  for (const [field, exact, start] of FIELDS) {
    for (const t of row[field]) {
      // A lone letter only matches the start of a name, never a place.
      const s = t === w ? exact
        : t.startsWith(w) && (w.length > 1 || field === 'last' || field === 'first') ? start : 0;
      if (s <= score) continue;
      score = s;
      kind = t !== w ? null : field === 'last' || field === 'first' ? 'name'
        : field === 'here' ? 'place' : null;
    }
  }
  return { score, kind };
}

// "peterson in virginia" should read as it sounds. IN is also Indiana, so the
// word is only dropped when a place follows it.
const queryWords = raw => {
  const all = words(raw);
  return all.filter((w, i) => !(i > 0 && i < all.length - 1 && ['in', 'from', 'near'].includes(w)));
};

/**
 * Returns { matches, loose }. Jackson is a surname and a city. When a word is
 * somebody's exact name, people who only match it another way (they live there,
 * used to, or go by it) are loose matches, so the headline count stays honest.
 */
export function search(index, raw) {
  const qs = queryWords(raw);
  if (!qs.length) return { matches: [], loose: [] };

  const hits = [];
  for (const row of index.rows) {
    const ms = [];
    for (const w of qs) {
      const m = matchWord(row, w);
      if (!m.score) break;
      ms.push(m);
    }
    if (ms.length === qs.length)
      hits.push({ p: row.p, ms, s: ms.reduce((n, m) => n + m.score, 0) + row.share });
  }
  hits.sort((a, b) => b.s - a.s || a.p.displayName.localeCompare(b.p.displayName));

  const meant = qs.map((_, i) =>
    hits.some(h => h.ms[i].kind === 'name') ? 'name'
      : hits.some(h => h.ms[i].kind === 'place') ? 'place' : null);
  const isClose = h => meant.every((k, i) => !k || h.ms[i].kind === k);

  const matches = hits.filter(isClose).map(h => h.p);
  const loose = hits.filter(h => !isClose(h)).map(h => h.p);
  // Words that never line up on one person: every hit is as good as any other.
  return matches.length ? { matches, loose } : { matches: loose, loose: [] };
}

/* ---------- recovery ---------- */

function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

const title = s => s.replace(/\b\w/g, c => c.toUpperCase());

/**
 * When a search finds nobody, find the nearest search that does. Tries the
 * closest spelling of the whole name first, then drops one word at a time.
 * Returns up to three { query, count }, best first.
 */
export function rescue(index, raw) {
  const qs = queryWords(raw);
  const found = new Map();
  const offer = q => {
    if (found.has(q)) return;
    const count = search(index, q).matches.length;
    if (count) found.set(q, count);
  };

  const typed = qs.join(' ');
  const max = typed.length > 9 ? 3 : typed.length > 5 ? 2 : 1;
  [...index.names.keys()]
    .map(n => ({ n, d: distance(typed, norm(n), max) }))
    .filter(x => x.d <= max)
    .sort((a, b) => a.d - b.d || index.names.get(b.n) - index.names.get(a.n) || a.n.localeCompare(b.n))
    .slice(0, 2)
    .forEach(x => offer(x.n));

  if (qs.length > 1) {
    // Drop from the end first: the name is usually typed before the place.
    for (let i = qs.length - 1; i >= 0 && found.size < 3; i--)
      offer(title(qs.filter((_, j) => j !== i).join(' ')));
  }
  return [...found].slice(0, 3).map(([query, count]) => ({ query, count }));
}
