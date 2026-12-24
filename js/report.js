// The report: every claim on the left, every source on the right, and a line
// between each claim and the source that made it.

import { esc, plural, searchHref } from './ui.js';
import { claimsOf, isSolid } from './claims.js';
import { SOURCES, SOURCE_BY_ID } from './pools.js';

const STRENGTH = { High: 'Strong', Medium: 'Fair', Low: 'Weak' };
const REFRESHED = { Continuous: 'all the time', Weekly: 'weekly', Monthly: 'monthly',
                    Quarterly: 'quarterly', Annual: 'yearly' };
const ADVICE = {
  High: 'That is as solid as this gets.',
  Medium: 'Worth a second source.',
  Low: 'Nothing else backs it up, so don’t lean on it.'
};
const SVG = 'http://www.w3.org/2000/svg';

export function reportView(p, byId, { sameName, back }) {
  const claims = claimsOf(p, byId);
  // Sources in the order their claims appear, which keeps the lines from tangling.
  const sources = [...new Set(claims.map(c => c.src))].map(id => SOURCE_BY_ID[id]);
  const silent = SOURCES.filter(s => !sources.includes(s));
  const solid = claims.filter(isSolid).length;

  let group = '';
  const row = (c, i) => {
    const first = c.group !== group;
    group = c.group;
    const name = `<span class="group">${first ? esc(c.group) : ''}</span>`;
    // A relative's name opens their report. The rest of the row traces the claim.
    return `
    <li class="claim ${STRENGTH[c.source.reliability].toLowerCase()}${first ? ' first' : ''}" data-i="${i}">
      ${c.personId ? `
        <div class="row">${name}<a href="#/report/${c.personId}">${esc(c.value)}</a>
          <button type="button" data-claim="${i}" aria-pressed="false" aria-label="Trace: ${esc(c.value)}, ${esc(c.label)}"><span class="label">${esc(c.label)}</span></button></div>`
      : `<button type="button" class="row" data-claim="${i}" aria-pressed="false">${name}
          <span class="value">${esc(c.value)}</span><span class="label">${esc(c.label)}</span></button>`}
      <div class="inline-answer" hidden></div>
    </li>`;
  };

  return `
  <article class="wrap report" data-id="${p.id}">
    <a class="back" href="${esc(back.href)}">${esc(back.label)}</a>
    <h1 tabindex="-1">${esc(p.fullName)}, <span>who does not exist</span></h1>
    <p class="who">${p.age}, ${esc(p.city)}, ${esc(p.state)}. ${plural(claims.length, 'claim')} from ${plural(sources.length, 'made-up source')}, and ${solid} of the claims ${solid === 1 ? 'is' : 'are'} solid.</p>

    <div class="answer" id="answer" role="status"></div>

    <div class="trace">
      <ul class="claims" aria-label="Claims">${claims.map(row).join('')}</ul>
      <svg class="lines" aria-hidden="true"><g class="all"></g><g class="on"></g></svg>
      <ul class="sources" aria-label="Sources">
        ${sources.map(s => `
        <li><button type="button" data-source="${s.id}" aria-pressed="false">
          <span class="value">${esc(s.name)}</span>
          <span class="dim">${STRENGTH[s.reliability]}, refreshed ${REFRESHED[s.cadence]}</span>
        </button></li>`).join('')}
      </ul>
    </div>

    <ul class="key" aria-label="What the lines mean">
      ${['High', 'Medium', 'Low'].map(r =>
        `<li><svg width="44" height="4" aria-hidden="true"><path class="${STRENGTH[r].toLowerCase()}" d="M0 2H44"/></svg>${STRENGTH[r]} source</li>`).join('')}
    </ul>

    <div class="notes">
      <section>
        <h2>Who had nothing to say</h2>
        <p>${silent.length ? `${esc(silent.map(s => s.name).join(', '))}. A gap here means the source was checked and came back empty.` : 'Every source had something.'}</p>
      </section>
      <section>
        <h2>How the records were joined</h2>
        <p>Record ${esc(p.id)}, household ${esc(p.householdId)}, region ${esc(p.region)}, last updated ${esc(p.lastUpdated)}. Real sites hide this step. It decides whether a report is about one person or two people mixed together.</p>
        ${sameName > 1 ? `<p><a href="${esc(searchHref(p.displayName))}">${sameName - 1 === 1 ? 'One other person' : `${sameName - 1} other people`} here ${sameName - 1 === 1 ? 'is' : 'are'} called ${esc(p.displayName)}</a></p>` : ''}
      </section>
      <section>
        <h2>About this person</h2>
        <p>${esc(p.fullName)} was made up by a random number generator when this page loaded. If you know someone real with this name, none of this describes them. No criminal records are ever invented.</p>
      </section>
    </div>
  </article>`;
}

/**
 * Wires up a rendered report. `start` is { claim } or { source } from the URL,
 * and `onPick` is told about each change so the URL can follow. Returns a
 * function that stops listening.
 */
export function mountReport(root, p, byId, start, onPick) {
  const claims = claimsOf(p, byId);
  const trace = root.querySelector('.trace');
  const svg = root.querySelector('.lines');
  const answer = root.querySelector('#answer');
  const li = i => root.querySelector(`.claim[data-i="${i}"]`);
  const sourceBtn = id => root.querySelector(`[data-source="${id}"]`);
  let pick = null;

  const isOn = c => !!pick && (pick.source ? c.src === pick.source : claims[pick.claim] === c);

  // The bar at the top names the claim, because its row may be scrolled away.
  function answerHtml(inBar) {
    if (!pick) return '<p>Pick a claim to see who made it, or a source to see all it said.</p>';
    if (pick.source) {
      const s = SOURCE_BY_ID[pick.source];
      const n = claims.filter(isOn).length;
      const advice = { High: 'It is a strong source.', Medium: 'It is a fair source.',
                       Low: `It is a weak source, so check ${n === 1 ? 'it' : 'each one'}.` }[s.reliability];
      return `<p><b>${esc(s.name)}</b> made ${n} of the ${claims.length} claims here. ${advice}</p>`;
    }
    const c = claims[pick.claim];
    const n = claims.filter(x => x.src === c.src).length;
    const next = [
      c.personId ? `<a href="#/report/${c.personId}">Open ${esc(byId.get(c.personId).displayName)}</a>` : '',
      n > 1 ? `<button type="button" class="link" data-source="${c.src}">See all ${n} from this source</button>` : ''
    ].join('');
    const said = inBar
      ? `${esc(c.value)}: only <b>${esc(c.source.name)}</b> says so, last seen in ${c.year}.`
      : `Only <b>${esc(c.source.name)}</b> says so, last seen in ${c.year}.`;
    return `<p>${said} ${ADVICE[c.source.reliability]}${
      c.detail ? ` <span class="dim">${esc(c.detail)}</span>` : ''}</p>${next ? `<div class="next">${next}</div>` : ''}`;
  }

  // Positions are measured, not assumed, so rows can wrap and fonts can load.
  function curve(c, i, box) {
    const a = li(i).querySelector('.row').getBoundingClientRect();
    const b = sourceBtn(c.src).getBoundingClientRect();
    const y1 = a.top + a.height / 2 - box.top, y2 = b.top + b.height / 2 - box.top, w = box.width;
    return `M0 ${y1.toFixed(1)}C${w / 2} ${y1.toFixed(1)} ${w / 2} ${y2.toFixed(1)} ${w} ${y2.toFixed(1)}`;
  }

  function paths(group, list, cls) {
    group.replaceChildren(...list.map(({ d, c }) => {
      const el = document.createElementNS(SVG, 'path');
      el.setAttribute('d', d);
      el.setAttribute('class', cls || STRENGTH[c.source.reliability].toLowerCase());
      if (cls) el.setAttribute('pathLength', '1');
      return el;
    }));
  }

  function draw(animate) {
    const box = svg.getBoundingClientRect();
    if (!box.width) return;               // phone layout: answers open in place
    const all = claims.map((c, i) => ({ c, d: curve(c, i, box) }));
    paths(svg.querySelector('.all'), all);
    paths(svg.querySelector('.on'), all.filter(x => isOn(x.c)), animate ? 'draw' : 'still');
  }

  function set(next, animate = true) {
    pick = next;
    answer.innerHTML = answerHtml(true);
    claims.forEach((c, i) => {
      const el = li(i), on = isOn(c);
      el.classList.toggle('is-on', on);
      el.querySelector('[data-claim]').setAttribute('aria-pressed', on);
      const inline = el.querySelector('.inline-answer');
      const open = on && !pick.source;
      inline.hidden = !open;
      inline.innerHTML = open ? answerHtml(false) : '';
    });
    const src = pick && (pick.source || claims[pick.claim].src);
    root.querySelectorAll('.sources [data-source]').forEach(b => {
      b.classList.toggle('is-on', b.dataset.source === src);
      b.setAttribute('aria-pressed', !!pick && b.dataset.source === pick.source);
    });
    draw(animate);
  }

  // Pressing the same thing again takes it back.
  const toggle = next => {
    const same = pick && pick.claim === next.claim && pick.source === next.source;
    set(same ? null : next);
    onPick(pick);
  };

  const onClick = e => {
    const s = e.target.closest('[data-source]');
    const c = e.target.closest('[data-claim]');
    if (s) toggle({ source: s.dataset.source });
    else if (c) toggle({ claim: Number(c.dataset.claim) });
  };
  const onKey = e => {
    if (e.key === 'Escape' && pick) { set(null); onPick(null); }
  };
  root.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => draw(false));
  ro.observe(trace);

  // Open on a weak claim: seeing how little is behind it is the point.
  const weak = claims.findIndex(c => c.source.reliability === 'Low' && c.group === 'Work');
  const anyWeak = claims.findIndex(c => c.source.reliability === 'Low');
  const valid = start.source ? claims.some(c => c.src === start.source)
    : Number.isInteger(start.claim) && !!claims[start.claim];
  set(valid ? start : { claim: Math.max(0, weak >= 0 ? weak : anyWeak) }, false);

  return () => {
    ro.disconnect();
    root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
  };
}
