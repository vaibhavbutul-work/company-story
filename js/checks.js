// Reads the raw filings, finds the problems in them and works out what each
// year should show. The raw records are never changed.
//
// No filing ID is written in this file. Every problem is found by a rule.

import { money, percent, percentText, times, longDate, list, word, plural, filedNumber } from './format.js';

const TO_LAKHS = { rupees: 1 / 100000, lakhs: 1, crores: 100 };

// "Lakh", "LAKHS" and " lakhs " all mean lakhs. Any other word is not guessed.
const UNIT_NAMES = new Map(Object.keys(TO_LAKHS).flatMap((unit) => [[unit, unit], [unit.slice(0, -1), unit]]));
const readUnit = (text) => (typeof text === 'string' ? UNIT_NAMES.get(text.trim().toLowerCase()) ?? null : null);

export const FAR = 10;  // out of line: more than 10 times away from the years around it
const NEAR = 3;  // back in line: within 3 times of the years around it

// ---------- Reading single values ----------

export function parseDate(text) {
  if (typeof text !== 'string') return null;
  let y; let m; let d; let written = 'usual';
  let match = text.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    [y, m, d] = match.slice(1).map(Number);
  } else {
    match = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!match) return null;
    [d, m, y] = match.slice(1).map(Number);
    written = 'other';
  }
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return { y, m, d, written, day: Math.round(check.getTime() / 86400000) };
}

// "2016-17" -> 2016. Anything else -> null.
export function parseYear(text) {
  const match = typeof text === 'string' && text.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const start = Number(match[1]);
  return (start + 1) % 100 === Number(match[2]) ? start : null;
}

export function yearName(start) {
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

// The financial year (April to March) that a date falls in.
export function yearOfDate(date) {
  return date.m >= 4 ? date.y : date.y - 1;
}

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function idNumber(id) {
  const match = id.match(/(\d+)\D*$/);
  return match ? Number(match[1]) : null;
}

// ---------- One record ----------

const NEEDS_YEAR = ['Accounts', 'Annual return'];

const NEEDS_NUMBER = {
  Incorporation: 'capital_inr',
  'Annual return': 'shareholders',
  'Share allotment': 'raised_inr',
  'Loan registered': 'amount_inr',
  'Loan repaid': 'amount_inr',
};

function readRecord(raw, index) {
  const record = { raw, index, faults: [], tags: [], same: null };
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    record.id = '';
    record.form = '';
    record.date = null;
    record.year = null;
    record.unusable = true;
    record.faults.push('it is not a filing record');
    return record;
  }

  record.id = typeof raw.id === 'string' || typeof raw.id === 'number' ? String(raw.id).trim() : '';
  record.form = typeof raw.form === 'string' ? raw.form.trim() : '';
  record.date = parseDate(raw.filed);
  record.year = parseYear(raw.financial_year);

  if (!record.id) record.faults.push('it has no filing ID');
  if (!record.form) record.faults.push('it does not say which form it is');
  if (!record.date) {
    record.faults.push(raw.filed ? `the date "${raw.filed}" is not a real date` : 'it has no filing date');
  }
  if (NEEDS_YEAR.includes(record.form) && record.year === null) {
    record.faults.push(raw.financial_year
      ? `the financial year "${raw.financial_year}" can't be read` : 'it has no financial year');
  }

  const key = NEEDS_NUMBER[record.form];
  if (key && !isNumber(raw[key])) {
    record.faults.push(`its ${key.replace('_inr', '').replaceAll('_', ' ')} is not a number`);
  }

  if (record.form === 'Accounts') {
    record.unit = readUnit(raw.unit);
    record.filedUnit = record.unit;
    if (!record.unit) record.faults.push(raw.unit ? `the unit "${raw.unit}" is not known` : 'it has no unit');
    if (!isNumber(raw.revenue)) record.faults.push('its revenue is not a number');
    if (!isNumber(raw.profit)) record.faults.push('its profit is not a number');
  }
  return record;
}

export function inLakhs(record, key, unit = record.unit) {
  const value = record.raw[key];
  return unit && isNumber(value) ? value * TO_LAKHS[unit] : null;
}

// Written by hand because older phones don't have Map.groupBy.
function groupBy(items, key) {
  const groups = new Map();
  for (const item of items) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
}

const rupees = (value) => (isNumber(value) ? value * TO_LAKHS.rupees : null);

// ---------- Problems ----------
// Each finder returns cards: { kind, title, ids, says, why, did }

function findCopies(records, problems) {
  const byId = groupBy(records.filter((r) => r.id), (r) => r.id);
  for (const [id, group] of byId) {
    if (group.length < 2) continue;
    // The same day or the same unit written two ways is still the same filing.
    const fingerprint = (r) => JSON.stringify({
      ...r.raw, filed: r.date ? r.date.day : r.raw.filed, ...(r.unit ? { unit: r.unit } : {}),
    });
    const first = group[0];
    const copies = group.slice(1).filter((r) => fingerprint(r) === fingerprint(first));
    const others = group.slice(1).filter((r) => fingerprint(r) !== fingerprint(first));

    if (copies.length) {
      for (const copy of copies) copy.same = first;
      for (const r of [first, ...copies]) r.tags.push('Listed twice');
      const what = `${first.year !== null ? `${yearName(first.year)} ` : ''}${first.form.toLowerCase() || 'record'}`;
      const dates = [...new Set([first, ...copies].map((r) => r.raw.filed))];
      problems.push({
        kind: 'copy',
        title: 'Listed twice',
        ids: [id],
        says: dates.length > 1
          ? `The same ${what} appear ${copies.length === 1 ? 'twice' : `${copies.length + 1} times`}, dated ${list(dates)}.`
          : `The same ${what} appear ${copies.length === 1 ? 'twice' : `${copies.length + 1} times`}.`,
        why: dates.length > 1
          ? 'It is the same day written two ways. Counting both would double that year.'
          : 'Counting both would double it.',
        did: 'Counted it once. Both entries are still in the original filings.',
      });
    }
    if (others.length) {
      for (const r of [first, ...others]) r.tags.push('Same ID');
      problems.push({
        kind: 'clash',
        title: 'Same ID, different details',
        ids: [id],
        says: `${word(others.length + 1)} filings share the ID ${id}, but they don't say the same thing.`.replace(/^./, (c) => c.toUpperCase()),
        why: 'A filing ID should belong to one filing only.',
        did: 'Kept them all, because we can’t tell which one has the wrong ID.',
      });
    }
  }
}

function pickAccounts(records, problems) {
  const usable = records.filter((r) => r.form === 'Accounts' && !r.same && r.year !== null);
  const byYear = groupBy(usable, (r) => r.year);
  const chosen = new Map();
  for (const [year, group] of byYear) {
    const readable = group.filter((r) => r.unit && (isNumber(r.raw.revenue) || isNumber(r.raw.profit)));
    const pool = readable.length ? readable : group;
    const latest = pool.reduce((a, b) => ((b.date?.day ?? -Infinity) >= (a.date?.day ?? -Infinity) ? b : a));
    chosen.set(year, latest);
    if (group.length < 2) continue;

    const older = group.filter((r) => r !== latest);
    latest.replaces = older;
    const revised = /revis/i.test(latest.raw.note ?? '');
    if (revised) latest.tags.push('Revised');
    for (const r of older) r.tags.push('Replaced');
    const describe = (r) => `${r.id}: revenue ${money(inLakhs(r, 'revenue')) || 'not readable'}, profit ${money(inLakhs(r, 'profit')) || 'not readable'}`;
    problems.push({
      kind: 'versions',
      title: `${word(group.length)} versions of one year`.replace(/^./, (c) => c.toUpperCase()),
      ids: [...older, latest].map((r) => r.id),
      says: `${yearName(year)} has ${word(group.length)} sets of accounts. ${[...older, latest].map(describe).join('. ')}${revised ? ' (marked "Revised")' : ''}.`,
      why: 'Using both would count the year twice. The file gives no reason for the change.',
      did: `Used ${latest.id}, the one filed last. The earlier one is still in the original filings.`,
    });
  }
  return chosen;
}

// The unit rule. See decisions.md.
// Only the unit can change. The number, date, year and ID stay as filed.
export function applyUnitRule(chosen) {
  const known = () => [...chosen.values()]
    .filter((r) => r.unit && isNumber(r.raw.revenue) && r.raw.revenue > 0)
    .sort((a, b) => a.year - b.year);
  const gap = (a, b) => Math.max(a / b, b / a);
  const corrected = [];

  // Check again after each correction, so a wrong year does not make the
  // years next to it look wrong.
  for (let pass = 0; pass <= chosen.size; pass += 1) {
    const years = known();
    const hit = years.findIndex((r, i) => {
      if (i === 0 || i === years.length - 1 || corrected.some((c) => c.record === r)) return false;
      const [before, here, after] = [years[i - 1], r, years[i + 1]].map((x) => inLakhs(x, 'revenue'));
      const tooSmall = here * FAR < before && here * FAR < after;
      const tooBig = here > before * FAR && here > after * FAR;
      if (!tooSmall && !tooBig) return false;
      const fits = Object.keys(TO_LAKHS).filter((unit) => unit !== r.unit
        && gap(inLakhs(r, 'revenue', unit), before) <= NEAR
        && gap(inLakhs(r, 'revenue', unit), after) <= NEAR);
      if (fits.length !== 1) return false;
      corrected.push({ record: r, before: years[i - 1], after: years[i + 1], filed: here, unit: fits[0] });
      return true;
    });
    if (hit === -1) break;
    corrected.at(-1).record.unit = corrected.at(-1).unit;
  }

  return corrected;
}

// The jump rule. See decisions.md.
// Runs after the unit rule, so it only sees jumps that were not corrected.
function isJump(a, b, key) {
  if (a === b) return false;
  // Nothing is "10 times" a zero. Sales that go to or from zero still need a
  // warning. Profit that turns into a loss is a normal event, so it does not.
  if (a * b <= 0) return key === 'revenue';
  return Math.max(a / b, b / a) > FAR * (1 + 1e-9);
}

// Trusts the longest row of years that has no jump inside it. If two rows are
// equally long we can't tell which one is right, so only years in both count.
export function trustedYears(records, key) {
  const values = records.map((r) => inLakhs(r, key));
  const upTo = [];
  const onward = [];
  const longest = (from, others, lengths) => 1 + Math.max(0,
    ...others.filter((i) => !isJump(values[from], values[i], key)).map((i) => lengths[i]));
  const places = values.map((_, i) => i);
  for (const i of places) upTo[i] = longest(i, places.slice(0, i), upTo);
  for (const i of [...places].reverse()) onward[i] = longest(i, places.slice(i + 1), onward);
  const best = Math.max(0, ...upTo);
  const inLongest = places.filter((i) => upTo[i] + onward[i] - 1 === best);
  return records.filter((_, i) => inLongest.includes(i)
    && inLongest.filter((j) => upTo[j] === upTo[i]).length === 1);
}

function findJumps(chosen, problems) {
  const accounts = [...chosen.values()].sort((a, b) => a.year - b.year);
  for (const r of accounts) r.doubt = { revenue: false, profit: false };

  for (const key of ['revenue', 'profit']) {
    // If revenue is doubtful, profit in the same filing already is too.
    const known = accounts.filter((r) => inLakhs(r, key) !== null && !r.doubt[key]);
    const trusted = trustedYears(known, key);
    const doubtful = known.filter((r) => !trusted.includes(r));
    for (const r of doubtful) {
      r.doubt[key] = true;
      if (key === 'revenue') r.doubt.profit = true;
      r.tags.push(key === 'revenue' ? 'Doubtful' : 'Profit doubtful');
    }
    // One card for each group of doubtful years that sit next to each other.
    const groups = [];
    known.forEach((r, i) => {
      if (!doubtful.includes(r)) return;
      if (i > 0 && doubtful.includes(known[i - 1])) groups.at(-1).push(r);
      else groups.push([r]);
    });
    for (const group of groups) problems.push(jumpCard(group, known, key));
  }
}

function jumpCard(group, known, key) {
  const jumps = [];
  known.forEach((now, i) => {
    const before = known[i - 1];
    if (!before || (!group.includes(now) && !group.includes(before))) return;
    const [a, b] = [inLakhs(before, key), inLakhs(now, key)];
    if (!isJump(a, b, key)) return;
    const size = a * b > 0 ? `, ${times(Math.max(a / b, b / a))} times ${Math.abs(b) > Math.abs(a) ? 'bigger' : 'smaller'}` : '';
    jumps.push(`from ${money(a)} in ${yearName(before.year)} to ${money(b)} in ${yearName(now.year)}${size}`);
  });
  const name = key === 'revenue' ? 'Revenue' : 'Profit';
  const says = group.slice(0, 4).map((r) => `${yearName(r.year)}: ${filedFigures(r)}.`);
  if (group.length > 4) says.push(`And ${group.length - 4} more ${plural(group.length - 4, 'year')}.`);
  return {
    kind: 'doubt',
    title: `${name} jumps more than ${FAR} times`,
    ids: group.slice(0, 6).map((r) => r.id),
    says: says.join(' '),
    why: `${name} goes ${jumps.slice(0, 3).join('; then ')}. A jump this big is often a wrong unit or a typing mistake, but it can be real.`,
    did: `Shown as filed and marked "${key === 'revenue' ? 'Doubtful' : 'Profit doubtful'}". There is not enough in the file to correct it.${key === 'revenue' ? ` The line at the top does not use ${group.length === 1 ? 'this year' : 'these years'}.` : ''}`,
  };
}

function findUnitProblems(chosen, problems) {
  for (const { record: r, before, after, filed } of applyUnitRule(chosen)) {
    r.tags.push('Unit corrected');
    const b = inLakhs(before, 'revenue');
    const a = inLakhs(after, 'revenue');
    const swing = filed < b
      ? `Sales would fall ${percentText(percent(b, filed))} from ${yearName(before.year)}, then grow ${times(a / filed)} times by ${yearName(after.year)}.`
      : `Sales would grow ${times(filed / b)} times from ${yearName(before.year)}, then fall ${percentText(percent(filed, a))} by ${yearName(after.year)}.`;
    problems.push({
      kind: 'unit',
      title: 'Unit looks wrong',
      ids: [r.id],
      says: `${yearName(r.year)}: ${filedFigures(r)}.`,
      why: `${swing}`,
      did: `Changed the unit to ${r.unit}, the only one that fits the years around it: ${money(inLakhs(r, 'revenue'))} revenue, ${money(inLakhs(r, 'profit'))} profit. The numbers are as filed. The file itself does not confirm this.`,
    });
  }
}

// The unit word exactly as it was filed.
export const filedUnitText = (r) => String(r.raw.unit ?? '').trim();

export function filedFigures(r) {
  const part = (key) => (isNumber(r.raw[key]) ? filedNumber(r.raw[key]) : 'not readable');
  return `revenue ${part('revenue')}, profit ${part('profit')} ${filedUnitText(r)}`.trim();
}

function findEarlyRepayments(records, problems) {
  const loans = records.filter((r) => r.form === 'Loan registered' && !r.same);
  const used = new Set();
  for (const r of records.filter((x) => x.form === 'Loan repaid' && !x.same)) {
    const matches = loans.filter((l) => !used.has(l)
      && l.raw.lender === r.raw.lender && l.raw.amount_inr === r.raw.amount_inr);
    const inOrder = matches.find((l) => l.date && r.date && l.date.day <= r.date.day);
    const loan = inOrder ?? matches[0];
    if (loan) used.add(loan);
    if (!loan || inOrder || !r.date || !loan.date) continue;

    r.undated = true;
    r.loan = loan;
    r.tags.push('Date unclear');
    const months = Math.max(1, Math.round((loan.date.day - r.date.day) / 30.44));
    const around = idNeighbours(r, records);
    r.clue = around
      ? `Its ID sits between ${around[0].id} (${longDate(around[0].date)}) and ${around[1].id} (${longDate(around[1].date)}), so it was probably filed around then. IDs don't always follow dates, so this is only a clue.`
      : '';
    problems.push({
      kind: 'loan',
      title: 'Loan repaid before it was registered',
      ids: [r.id, loan.id],
      says: `${money(rupees(r.raw.amount_inr))} repaid to ${r.raw.lender}, filed ${longDate(r.date)}.`,
      why: `The same loan was registered on ${longDate(loan.date)}, about ${word(months)} ${plural(months, 'month')} later.`,
      did: `Left the date as filed and gave it no year.${r.clue ? ` ${r.clue}` : ''}`,
    });
  }
}

function idNeighbours(record, records) {
  const here = idNumber(record.id);
  if (here === null) return null;
  const others = records
    .filter((r) => r !== record && r.id && r.date && !r.same && idNumber(r.id) !== null)
    .sort((a, b) => idNumber(a.id) - idNumber(b.id));
  const before = others.filter((r) => idNumber(r.id) < here).at(-1);
  const after = others.find((r) => idNumber(r.id) > here);
  return before && after ? [before, after] : null;
}

function findMissingYears(chosen, problems) {
  const years = [...chosen.keys()].sort((a, b) => a - b);
  const missing = [];
  for (let y = years[0]; y < years.at(-1); y += 1) if (!chosen.has(y)) missing.push(y);
  if (missing.length) {
    const before = chosen.get(years.filter((y) => y < missing[0]).at(-1));
    const after = chosen.get(years.find((y) => y > missing[0]));
    problems.push({
      kind: 'missing',
      title: missing.length === 1 ? `No accounts for ${yearName(missing[0])}` : `No accounts for ${missing.length} years`,
      ids: [],
      label: 'No filing ID',
      says: missing.length === 1
        ? `Accounts for ${yearName(before.year)} (${before.id}), then ${yearName(after.year)} (${after.id}). Nothing in between.`
        : `There are no accounts for ${list(missing.map(yearName), 6)}.`,
      why: `We can't tell what sales or profit were in ${missing.length === 1 ? 'that year' : 'those years'}.`,
      did: `Left ${missing.length === 1 ? 'the year' : 'the years'} empty and labelled. We did not guess a number.`,
    });
  }
  return missing;
}

function findMissingReturns(records, first, last, problems) {
  const returns = records.filter((r) => r.form === 'Annual return' && !r.same && r.year !== null);
  const have = [...new Set(returns.map((r) => r.year))].sort((a, b) => a - b);
  const missing = [];
  for (let y = first; y <= last; y += 1) if (!have.includes(y)) missing.push(y);
  const settled = missing.filter((y) => y !== last);
  if (!settled.length) return;
  const counts = returns.filter((r) => isNumber(r.raw.shareholders)).sort((a, b) => a.year - b.year);
  const changed = counts.length > 1 && counts[0].raw.shareholders !== counts.at(-1).raw.shareholders;
  problems.push({
    kind: 'returns',
    title: 'Annual returns missing',
    ids: [],
    label: `${settled.length} ${plural(settled.length, 'year')}`,
    says: `${have.length ? `Annual returns are here for ${list(have.map(yearName), 6)} only.` : 'There are no annual returns.'} Missing: ${list(settled.map(yearName), 6)}.${missing.includes(last) ? ` ${yearName(last)} is not here either, but it may not have been due yet.` : ''}`,
    why: changed
      ? `An annual return shows who owns the company. Without them we can't tell when shareholders went from ${counts[0].raw.shareholders} to ${counts.at(-1).raw.shareholders}.`
      : 'An annual return shows who owns the company, so we can’t follow the owners in those years.',
    did: 'Listed the missing years. "Not in this file" does not mean the company never filed them.',
  });
}

function findUnreadable(records, problems) {
  for (const r of records.filter((x) => x.faults.length && !x.same)) {
    r.tags.push('Not fully readable');
    problems.push({
      kind: 'unreadable',
      title: 'Part of a filing can’t be read',
      ids: r.id ? [r.id] : [],
      label: r.id ? '' : `Record ${r.index + 1}`,
      says: `${r.id || `Record ${r.index + 1} in the file`}${r.form ? ` (${r.form})` : ''}: ${list(r.faults)}.`,
      why: 'We can’t use what we can’t read.',
      did: 'Used the parts that are readable and left the rest out. We did not guess.',
    });
  }
}

// ---------- Looks wrong, but is probably fine ----------

function findProbablyFine(records, chosen, incorporation, problems) {
  const notes = [];
  const add = (title, ids, text) => notes.push({ title, ids: [...new Set(ids)].filter(Boolean), text });
  const live = records.filter((r) => !r.same);
  const accounts = [...chosen.values()].sort((a, b) => a.year - b.year);

  const losses = accounts.filter((r) => isNumber(r.raw.profit) && r.raw.profit < 0);
  if (losses.length) {
    add('Profit is below zero', losses.map((r) => r.id),
      `These read as real losses, in ${list(losses.map((r) => yearName(r.year)), 6)}. We show them as losses and don't guess the cause.`);
  }

  const late = accounts.filter((r) => r.date && r.date.day > parseDate(`${r.year + 1}-10-31`).day);
  for (const r of late.filter((x) => !x.replaces)) {
    const covid = r.year === 2019 && r.date.day <= parseDate('2021-02-15').day;
    add('Accounts filed later than usual', [r.id], covid
      ? `Filed ${longDate(r.date)}, not by October. Deadlines for ${yearName(r.year)} were extended because of Covid, so we don't call it late.`
      : `Filed ${longDate(r.date)}. Accounts are usually filed by the end of October. The file does not say if there was an extension.`);
  }

  const units = groupBy(accounts.filter((r) => r.filedUnit), (r) => r.filedUnit);
  if (units.size > 1) {
    const main = [...units.values()].reduce((a, b) => (b.length > a.length ? b : a));
    const odd = accounts.filter((r) => r.filedUnit && !main.includes(r) && !r.tags.includes('Unit corrected'));
    if (odd.length) {
      add('Amounts are in different units', odd.map((r) => r.id),
        `Some accounts are in ${list([...units.keys()])}. We converted them, so every year can be compared.`);
    }
  }

  if (incorporation?.date && accounts.length) {
    const first = accounts[0];
    if (isPartYear(first.year, incorporation)) {
      add('The first year is very small', [first.id],
        `The company started on ${longDate(incorporation.date)}, so ${yearName(first.year)} is not a full year. We measure growth from the next year.`);
    }
  }

  const left = live.filter((r) => r.form === 'Director left' && r.date);
  for (const l of left) {
    const j = live.find((r) => r.form === 'Director joined' && r.date?.day === l.date.day);
    if (j) {
      add('A director left and another joined on one day', [l.id, j.id],
        'A private company needs at least two directors, so a swap makes sense. The date is when it was filed. The file does not say when it happened.');
      break;
    }
  }

  const counts = live.filter((r) => r.form === 'Annual return' && r.year !== null && isNumber(r.raw.shareholders))
    .sort((a, b) => a.year - b.year);
  if (counts.length > 1 && counts[0].raw.shareholders !== counts.at(-1).raw.shareholders) {
    const shares = live.find((r) => r.form === 'Share allotment' && r.date);
    add('The number of shareholders jumps', [counts.at(-1).id, shares?.id],
      `It goes from ${counts[0].raw.shareholders} to ${counts.at(-1).raw.shareholders} by ${yearName(counts.at(-1).year)}.${shares ? ` New shares were issued in ${yearName(yearOfDate(shares.date))}, which may explain it, but the file does not say who got them.` : ''}`);
  }

  const dated = live.filter((r) => r.date && !r.undated && idNumber(r.id) !== null)
    .sort((a, b) => idNumber(a.id) - idNumber(b.id));
  const crossed = dated.filter((r, i) => (dated[i + 1] && dated[i + 1].date.day < r.date.day)
    || (dated[i - 1] && dated[i - 1].date.day > r.date.day));
  if (crossed.length) {
    add('Filing IDs are not in date order', crossed.slice(0, 6).map((r) => r.id),
      'The dates themselves are possible, so we sort by date and not by ID.');
  }

  const oddDates = live.filter((r) => r.date?.written === 'other' && !problems.some((p) => p.kind === 'copy' && p.ids.includes(r.id)));
  if (oddDates.length) {
    add('Some dates are written differently', oddDates.slice(0, 6).map((r) => r.id), 'We read them as day/month/year.');
  }

  if (accounts.length) {
    const last = accounts.at(-1);
    add(`Nothing after ${yearName(last.year)}`, [],
      `The accounts in this file end at ${yearName(last.year)}, so the story ends there too. The file does not say when it was made.`);
  }
  return notes;
}

export function isPartYear(year, incorporation) {
  const date = incorporation?.date;
  return Boolean(date) && yearOfDate(date) === year && !(date.m === 4 && date.d === 1);
}

// ---------- Everything together ----------

// Records we can't read come first, because they affect everything after them.
const PROBLEM_ORDER = ['unreadable', 'unit', 'doubt', 'loan', 'missing', 'versions', 'copy', 'clash', 'returns'];

export function readFilings(data) {
  if (data === null || typeof data !== 'object' || !Array.isArray(data.filings)) {
    const error = new Error('The file has no list of filings.');
    error.kind = 'shape';
    throw error;
  }

  const problems = [];
  const records = data.filings.map(readRecord);
  findCopies(records, problems);
  const chosen = pickAccounts(records, problems);
  findUnitProblems(chosen, problems);
  findJumps(chosen, problems);
  findEarlyRepayments(records, problems);
  findMissingYears(chosen, problems);

  const live = records.filter((r) => !r.same && !r.unusable);
  const incorporation = live.find((r) => r.form === 'Incorporation');

  // Every year from the first thing that happened to the last.
  const placed = (r) => (r.year !== null ? r.year : r.date && !r.undated ? yearOfDate(r.date) : null);
  const spans = live.map(placed).filter((y) => y !== null);
  const years = [];
  if (spans.length) {
    const first = Math.min(...spans);
    const last = Math.max(...spans);
    if (chosen.size) findMissingReturns(records, Math.min(...chosen.keys()), Math.max(...chosen.keys()), problems);
    for (let y = first; y <= last; y += 1) {
      const accounts = chosen.get(y) ?? null;
      years.push({
        year: y,
        name: yearName(y),
        accounts,
        revenue: accounts ? inLakhs(accounts, 'revenue') : null,
        profit: accounts ? inLakhs(accounts, 'profit') : null,
        part: isPartYear(y, incorporation),
        corrected: Boolean(accounts?.tags.includes('Unit corrected')),
        doubt: accounts?.doubt ?? { revenue: false, profit: false },
        filings: live.filter((r) => placed(r) === y)
          .sort((a, b) => (a.date?.day ?? Infinity) - (b.date?.day ?? Infinity)),
      });
    }
  }
  findUnreadable(records, problems);
  problems.sort((a, b) => PROBLEM_ORDER.indexOf(a.kind) - PROBLEM_ORDER.indexOf(b.kind));

  return {
    company: typeof data.company === 'string' && data.company.trim() ? data.company.trim() : 'Unnamed company',
    note: typeof data.note === 'string' ? data.note : '',
    records,
    years,
    incorporation,
    undated: live.filter((r) => placed(r) === null),
    problems,
    fine: findProbablyFine(records, chosen, incorporation, problems),
  };
}

export { rupees, isNumber };
