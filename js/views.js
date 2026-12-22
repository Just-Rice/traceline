// Search, pricing, about, and the two pages for when something goes wrong.

import { esc, plural, searchHref } from './ui.js';
import { tally, tallyText } from './claims.js';
import { rescue } from './search.js';

export const PAGE_SIZE = 12;

/* ---------- search ---------- */

export function searchView() {
  return `
  <div class="wrap search">
    <h1><label for="q">Who are you looking for?</label></h1>
    <div class="ask">
      <input id="q" type="text" inputmode="search" enterkeyhint="search" autocomplete="off"
        autocapitalize="words" spellcheck="false" placeholder="A name, a city">
      <button type="button" id="clear" class="btn" hidden>Clear</button>
    </div>
    <div class="line">
      <div id="results"></div>
    </div>
    <div class="line-end"><p id="count" role="status"></p></div>
  </div>`;
}

function personRow(p, byId) {
  const before = [...new Set(p.addresses.slice(1).map(a => a.city))].filter(c => c !== p.city);
  return `
  <li><a class="person" href="#/report/${p.id}">
    <span class="name">${esc(p.fullName)}</span>
    <span>${p.age}, ${esc(p.city)}, ${esc(p.state)}</span>
    <span class="dim">${before.length ? `Before that: ${esc(before.join(', '))}` : 'No earlier city'}</span>
    <span class="dim">${tallyText(tally(p, byId))}</span>
  </a></li>`;
}

const rows = (list, byId) => `<ul class="people">${list.map(p => personRow(p, byId)).join('')}</ul>`;

const tryButton = (q, note = '') =>
  `<a class="btn" href="${esc(searchHref(q))}">${esc(q)}${note ? ` <span class="dim">${esc(note)}</span>` : ''}</a>`;

/** The state of the page before anything is typed, or after it is cleared. */
export function idleBody(cleared) {
  return `
  <div class="say">
    <p>Traceline shows how people-search sites build a report, and how thin the evidence can be. Type a real name and you get a stranger who shares it.</p>
    <div class="btns">
      ${cleared ? tryButton(cleared, 'bring it back') : ''}
      ${tryButton('Diana Green', 'four people share it')}
      ${tryButton('Peterson in Virginia')}
      <button type="button" class="btn" data-random>Someone at random</button>
    </div>
  </div>`;
}

export function resultsBody({ matches, loose }, shown, byId) {
  const all = [...matches, ...loose];
  const a = matches.slice(0, shown);
  const b = loose.slice(0, Math.max(0, shown - matches.length));
  const left = all.length - a.length - b.length;
  return `
    ${rows(a, byId)}
    ${b.length ? `<h2 class="sub">${plural(loose.length, 'looser match', 'looser matches')}: a nickname, a middle name or a place</h2>${rows(b, byId)}` : ''}
    ${left ? `<button type="button" class="btn more" data-more>Show ${Math.min(left, PAGE_SIZE * 2)} more of ${left.toLocaleString()}</button>` : ''}`;
}

export function emptyBody(index, q) {
  const near = rescue(index, q);
  return `
  <div class="say">
    <p>${near.length
      ? `Nobody was invented to match “${esc(q)}”. ${near.length === 1 ? 'This comes' : 'These come'} closest.`
      : `Nobody was invented to match “${esc(q)}”. If you know someone real called that, they are not in here.`}</p>
    <div class="btns">
      ${near.map(n => tryButton(n.query, plural(n.count, 'person', 'people'))).join('')
        || `${tryButton('Diana Green', 'four people share it')}<button type="button" class="btn" data-random>Someone at random</button>`}
    </div>
  </div>`;
}

export function countText(n, typed, total) {
  if (!typed) return `${total.toLocaleString()} invented people are waiting`;
  if (n === 0) return 'No matches';
  return n === 1 ? 'One match, and they do not exist' : `${n.toLocaleString()} matches, and none of them exists`;
}

/* ---------- when something goes wrong ---------- */

export function missingView(id, lastId) {
  return `
  <div class="wrap page">
    <h1>Nobody has the number ${esc(id)}</h1>
    <p class="lead">Every invented person has a number from p00000 to ${esc(lastId)}, so this link has a typo or was cut short. Nothing was deleted.</p>
    <div class="btns"><a class="btn solid" href="#/">Search by name</a>
      <button type="button" class="btn" data-random>Someone at random</button></div>
  </div>`;
}

export function brokenView() {
  return `
  <div class="wrap page">
    <h1>This page didn’t draw</h1>
    <p class="lead">That is our mistake, not yours. The people are rebuilt from scratch on every load, so nothing is lost and reloading is safe.</p>
    <div class="btns"><button type="button" class="btn solid" data-reload>Reload</button>
      <a class="btn" href="#/">Back to search</a></div>
  </div>`;
}

/* ---------- pricing ---------- */

export function pricingView() {
  const plans = [
    { name: 'Preview', price: 'Free', job: 'Proves the record exists.',
      items: ['Name and rough age', 'Current city', 'How many records were found', 'Everything else blurred'] },
    { name: 'Full report', price: '$4', unit: 'a report', job: 'Sells the way to reach someone.',
      items: ['Phone numbers and emails', 'Every past address', 'Relatives and associates', 'Vehicles, licenses and filings'] },
    { name: 'Monitor', price: '$19', unit: 'a month', job: 'Turns one worry into a subscription.',
      items: ['Unlimited reports', 'Alerts when a person changes', 'Bulk lookup', 'Export to CSV'] }
  ];
  return `
  <div class="wrap page">
    <h1>How this genre charges</h1>
    <p class="lead">Traceline is free and hides nothing. This is the usual price ladder, laid out so you can see how it works. There is nothing to buy here.</p>
    <div class="plans">
      ${plans.map(p => `
        <section>
          <h2>${p.name}</h2>
          <p class="price">${p.price}${p.unit ? ` <span>${p.unit}</span>` : ''}</p>
          <p class="job">${p.job}</p>
          <ul>${p.items.map(i => `<li>${i}</li>`).join('')}</ul>
        </section>`).join('')}
    </div>
    <div class="prose">
      <h2>Why the paywall sits where it does</h2>
      <p>Look at what costs money: phone numbers, emails, addresses. Those let a buyer reach or find the person. The free tier gives away whatever makes the record look real, and holds back whatever makes it usable. That split is the whole business.</p>
    </div>
  </div>`;
}

/* ---------- about ---------- */

export function aboutView(stats) {
  const n = x => x.toLocaleString();
  return `
  <div class="wrap page">
    <h1>How it works</h1>
    <p class="lead">Traceline looks like a people-search site, but it never looks anyone up. All ${n(stats.people)} people were invented in your browser when this page loaded.</p>
    <div class="prose">
      <h2>Where the people come from</h2>
      <p>A random number generator with a fixed seed builds ${n(stats.households)} households. Each gets a surname, a home city, one or two adults and sometimes grown children. It then links relatives, adds associates from the same city, and walks each person’s addresses back in time.</p>
      <p>The seed never changes, so neither do the people. That is why a link such as <a href="#/report/p00315"><code>#/report/p00315</code></a> keeps working with no server behind it.</p>

      <h2>What the lines mean</h2>
      <p>A report is a list of claims. Each claim came from one source, and the line shows which. Solid lines are strong sources, such as a deed office. Dashed lines are fair. Dotted lines are weak, such as a marketing panel. The sources are invented too, but the pattern is how real reports are put together.</p>
      <p>Traceline gives no overall confidence score. It counts how many claims are solid and lets you judge.</p>

      <h2>What was left out on purpose</h2>
      <ul>
        <li><strong>Real data of any kind.</strong> Nothing is scraped, bought or matched to a real person, and nothing leaves your browser.</li>
        <li><strong>Criminal history.</strong> It is where a wrong match does the most harm, so only civil and administrative filings are invented.</li>
        <li><strong>Payments.</strong> Every report shows everything it holds.</li>
        <li><strong>Social security numbers, credit data and full birth dates.</strong> Only a birth month and year are made up.</li>
        <li><strong>Phone numbers that could ring.</strong> They all use the 555-01 range reserved for fiction.</li>
      </ul>

      <h2>If you wanted to ship this for real</h2>
      <p>The interface is the easy half. The Fair Credit Reporting Act governs how these reports may be used for jobs, housing and credit. Several states make data brokers register and honor deletion requests. Every source has its own terms.</p>
      <p>The hard problem is deciding when two records describe the same person. Get it wrong and someone else’s history lands on a real human’s name. That is why this demo stops here.</p>

      <h2>The numbers</h2>
      <dl class="facts">
        <div><dt>People</dt><dd>${n(stats.people)}</dd></div>
        <div><dt>Households</dt><dd>${n(stats.households)}</dd></div>
        <div><dt>Cities</dt><dd>${stats.cities} in ${stats.states} states</dd></div>
        <div><dt>Family links</dt><dd>${n(stats.relations)}</dd></div>
        <div><dt>Associate links</dt><dd>${n(stats.assocs)}</dd></div>
        <div><dt>Time to invent them</dt><dd>${stats.ms} ms</dd></div>
      </dl>
    </div>
  </div>`;
}
