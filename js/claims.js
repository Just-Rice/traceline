// Flattens a person into claims: one value, and the one source that made it.
//
// Every screen reads from here. The report draws these rows, search counts the
// solid ones, and both therefore always agree about how well backed a person is.

import { SOURCE_BY_ID } from './pools.js';

const span = (from, to) => `${from} to ${to || 'now'}`;

/**
 * `value` and `label` are what the row shows. `detail` is the rest of what the
 * record holds, shown once the claim is traced. `personId` is set when the
 * value is another invented person with a report of their own.
 */
export function claimsOf(p, byId) {
  const out = [];
  const add = (group, value, label, src, year, detail = '', personId = null) =>
    out.push({ group, value, label, src, year, detail, personId,
               source: SOURCE_BY_ID[src] });

  add('Identity', p.fullName, 'Legal name', p.identitySrc, p.identityObserved,
    `Goes by ${p.displayName}. Listed gender: ${p.gender}.`);
  add('Identity', `${p.birthMonth} ${p.birthYear}`, 'Born', p.identitySrc, p.identityObserved,
    'Only the month and year are kept.');
  for (const a of p.aliases) add('Identity', a, 'Also known as', 'crawl', p.identityObserved);

  for (const ph of p.phones)
    add('Contact', ph.number, ph.kind, ph.src, ph.observed,
      `${ph.lineType} line, last active ${ph.lastSeen}.`);
  for (const em of p.emails)
    add('Contact', em.address, 'Email', em.src, em.observed, `Status: ${em.status.toLowerCase()}.`);
  for (const so of p.socials)
    add('Contact', so.url, 'Profile', so.src, so.observed,
      `${so.network} account, last active ${so.lastActive}.`);

  for (const ad of p.addresses)
    add('Addresses', `${ad.line1}, ${ad.city}, ${ad.state} ${ad.zip}`,
      span(ad.fromYear, ad.toYear), ad.src, ad.observed,
      ad.type === 'Unknown' ? 'Not known whether it was owned or rented.' : `${ad.type}.`);

  for (const e of p.employment)
    add('Work', `${e.title}, ${e.employer}`, span(e.fromYear, e.toYear), e.src, e.observed);
  for (const e of p.education)
    add('Education', e.school, e.kind, e.src, e.observed, `Class of ${e.gradYear}.`);

  for (const l of p.licenses)
    add('Licenses', l.name, l.status, l.src, l.observed, `Issued ${l.issuedYear}.`);
  for (const b of p.businesses)
    add('Business', b.name, b.role, b.src, b.observed, `Filed ${b.filedYear}. ${b.status}.`);
  for (const v of p.vehicles)
    add('Vehicles', `${v.year} ${v.make} ${v.model}`, v.plate, v.src, v.observed, `${v.color}.`);

  for (const c of p.courtRecords)
    add('Filings', c.type, c.disposition, c.src, c.observed,
      `Case ${c.caseNumber}, filed ${c.filedYear}.`);

  const link = (group, x, label, detail) => {
    const q = byId.get(x.id);
    if (q) add(group, `${q.displayName}, ${q.age}`, label, x.src, p.identityObserved, detail, q.id);
  };
  for (const r of p.relatives)
    link('Family', r, r.relation, 'Worked out from who lived together, not from what they said.');
  for (const a of p.associates)
    link('Associates', a, a.basis, 'A lead, not a fact.');

  return out;
}

export const isSolid = c => c.source.reliability === 'High';

/** How many claims a person has, and how many come from a strong source. */
export function tally(p, byId) {
  const all = claimsOf(p, byId);
  return { total: all.length, solid: all.filter(isSolid).length };
}

/** The one phrase for this count, used wherever it appears. */
export const tallyText = t =>
  `${t.solid} of ${t.total} claims ${t.solid === 1 ? 'is' : 'are'} solid`;
