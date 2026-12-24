// Turns the checked years into plain sentences.

import { money, percent, percentText, times, longDate, list, word, plural, filedNumber } from './format.js';
import { rupees, isNumber, filedUnitText, FAR } from './checks.js';

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// ---------- The line at the top ----------

export function storyLine(story) {
  const filed = story.years.filter((y) => y.revenue !== null);
  if (!filed.length) return { lead: 'No accounts in this file', rest: ', so we can’t show how sales changed.', note: '' };

  // A doubtful figure is never used here.
  const known = filed.filter((y) => !y.doubt.revenue);
  const doubtful = filed.filter((y) => y.doubt.revenue);
  if (!known.length) {
    return {
      lead: 'We can’t say how sales changed',
      rest: ', because the figures jump more than 10 times and we can’t tell which are right.',
      note: alongTheWay(story),
    };
  }
  const leftOut = doubtful.length
    ? `${doubtful.length > 3 ? `${capital(word(doubtful.length))} years are` : `${list(doubtful.map((y) => y.name))} ${plural(doubtful.length, 'is', 'are')}`} left out here, because the sales ${plural(doubtful.length, 'figure looks', 'figures look')} doubtful.`
    : '';

  // Start from the first full year, so a short first year does not inflate growth.
  const full = known.filter((y) => !y.part);
  const start = full.length > 1 ? full[0] : known[0];
  const end = known.at(-1);
  if (start === end) return { lead: `Sales were ${money(end.revenue, { words: true })}`, rest: ` in ${end.name}, the only year ${doubtful.length ? 'with a figure we trust' : 'with accounts'}.`, note: join(leftOut, alongTheWay(story)) };

  const span = end.year - start.year;
  const inYears = `in ${word(span)} ${plural(span, 'year')}, from ${money(start.revenue, { words: true })} to ${money(end.revenue, { words: true })}.`;
  const change = start.revenue > 0 ? end.revenue / start.revenue : null;
  let lead;
  if (change === null) lead = 'Sales changed';
  else if (change >= 2) lead = `Sales grew ${times(change)}×`;
  else if (change > 1) lead = `Sales grew ${percentText(percent(start.revenue, end.revenue))}`;
  else if (change === 1) lead = 'Sales stayed the same';
  else lead = `Sales fell ${percentText(percent(start.revenue, end.revenue))}`;

  const corrected = [start, end].filter((y) => y.corrected);
  return {
    lead,
    rest: ` ${inYears}`,
    note: join(leftOut, alongTheWay(story),
      corrected.length ? `We corrected the unit of the ${list(corrected.map((y) => y.name))} ${plural(corrected.length, 'figure')}.` : ''),
  };
}

const join = (...parts) => parts.filter(Boolean).join(' ');

// Counts every year on the page, also a short first year, so the number is the
// same as the reader sees below. A loss counts even in a doubtful year: a wrong
// unit changes the size of a loss, not that it is one.
function alongTheWay(story) {
  const losses = story.years.filter((y) => y.profit !== null && y.profit < 0);
  const withAccounts = story.years.filter((y) => y.accounts).map((y) => y.year);
  const gaps = story.years.filter((y) => !y.accounts
    && y.year > Math.min(...withAccounts) && y.year < Math.max(...withAccounts));
  const which = (years) => (years.length <= 3 ? ` (${list(years.map((y) => y.name))})` : '');
  const parts = [];
  if (losses.length) parts.push(`${word(losses.length)} ${plural(losses.length, 'loss', 'losses')}${which(losses)}`);
  if (gaps.length) parts.push(`${word(gaps.length)} ${plural(gaps.length, 'year')} with no accounts${which(gaps)}`);
  return parts.length ? `${capital(list(parts))}.` : '';
}

// How one figure compares with the year before, in a few words. Used in the key
// facts and above the charts.
export function changeText(years, index, key) {
  const now = years[index];
  const before = years[index - 1];
  if (now[key] === null) return now.accounts ? 'Not readable in the file' : 'No accounts in the file';
  if (now.doubt[key]) return 'Doubtful, see problems';
  if (!before) return 'First year with accounts';
  if (before[key] === null) return `Nothing to compare with in ${before.name}`;
  if (before.doubt[key]) return `Not compared, ${before.name} is doubtful`;
  if (key === 'profit' && before.profit < 0) return now.profit < 0 ? 'A loss again' : `After a loss in ${before.name}`;
  if (key === 'profit' && now.profit < 0) return `A loss, after a profit in ${before.name}`;
  if (before[key] === 0) return '';
  const p = percent(before[key], now[key]);
  return `${p >= 0 ? 'Up' : 'Down'} ${percentText(p)} on ${before.corrected ? 'corrected ' : ''}${before.name}`;
}

// ---------- One year ----------

export function yearStory(story, index) {
  const year = story.years[index];
  const earlier = story.years.slice(0, index);
  // Later years are compared with the last figure we trust, not with a doubtful one.
  const lastKnown = earlier.filter((y) => y.revenue !== null && !y.doubt.revenue).at(-1) ?? null;
  const known = earlier.filter((y) => y.profit !== null && !y.doubt.profit);
  const started = year.filings.some((r) => r.form === 'Incorporation');

  const lines = [];
  const pills = [];
  if (year.part) pills.push({ text: 'Part year', tone: 'plain' });
  if (year.accounts?.tags.includes('Revised')) pills.push({ text: 'Revised', tone: 'plain' });
  if (year.corrected) pills.push({ text: 'Unit corrected', tone: 'warn' });
  if (year.doubt.revenue) pills.push({ text: 'Doubtful', tone: 'warn' });
  else if (year.doubt.profit) pills.push({ text: 'Profit doubtful', tone: 'warn' });

  const title = headline({ year, lastKnown, known, started });
  const growth = growthLine(year, lastKnown, title);
  if (growth) lines.push(growth);
  if (!year.accounts) lines.push('Sales and profit for this year are not known.');
  if (year.corrected) {
    const { raw, unit } = year.accounts;
    lines.push(`Filed as ${filedNumber(raw.revenue)} ${filedUnitText(year.accounts)}. We read it as ${unit}.`);
  }
  lines.push(...events(year));
  return { title, lines, pills };
}

function headline({ year, lastKnown, known, started }) {
  if (started) return 'The company starts';
  if (!year.accounts) return 'No accounts in the file';
  if (year.revenue === null && year.profit === null) return 'The accounts can’t be read';

  if (year.doubt.revenue) return 'Sales figure looks doubtful';

  const { revenue, profit } = year;
  const loss = profit !== null && profit < 0;
  if (profit !== null && !year.doubt.profit && known.length && !loss) {
    const crossed = profit >= 100 && known.every((y) => y.profit < 100);
    if (crossed) return 'Profit passes ₹1 crore';
    if (known.every((y) => y.profit < 0)) return 'First profit';
  }
  if (revenue === null) return loss ? 'A loss' : 'Sales can’t be read';
  if (!lastKnown || lastKnown.revenue <= 0) return loss ? 'A loss' : `Sales of ${money(revenue)}`;

  const ratio = revenue / lastKnown.revenue;
  const nextTo = lastKnown.year === year.year - 1;
  let move;
  if (!nextTo) move = `Sales reach ${money(revenue)}`;
  else if (ratio >= 2.95) move = `Sales grow ${times(ratio)}×`;
  else if (ratio > 2.05) move = 'Sales more than double';
  else if (ratio >= 1.95) move = 'Sales double';
  else if (ratio > 1.005) move = `Sales grow ${percentText(percent(lastKnown.revenue, revenue))}`;
  else if (ratio >= 0.995) move = 'Sales stay the same';
  else move = `Sales fall ${percentText(percent(lastKnown.revenue, revenue))}`;
  return loss ? `${move}, and a loss` : move;
}

function growthLine(year, lastKnown, title) {
  if (year.revenue === null || !lastKnown || lastKnown.revenue <= 0) return '';
  const gap = year.year - lastKnown.year;
  const ratio = year.revenue / lastKnown.revenue;
  if (year.doubt.revenue) {
    return ratio > 0 && Math.max(ratio, 1 / ratio) > FAR
      ? `That is ${times(Math.max(ratio, 1 / ratio))} times ${ratio > 1 ? 'bigger' : 'smaller'} than in ${lastKnown.name}.`
      : '';
  }
  const corrected = lastKnown.corrected ? 'corrected ' : '';
  if (gap > 1) {
    return `That is ${ratio >= 1.05 ? `${times(ratio)}×` : `${percentText(ratio * 100)} of`} the ${corrected}sales of ${lastKnown.name}, ${word(gap)} years earlier.`;
  }
  if (title.startsWith('Sales')) return corrected ? `Compared with the corrected ${lastKnown.name} figure.` : '';
  if (lastKnown.part) return 'This is the first full year.';
  const p = percent(lastKnown.revenue, year.revenue);
  if (Math.abs(p) < 0.5) return 'Sales stay the same.';
  return `Sales ${p > 0 ? 'grow' : 'fall'} ${percentText(p)}${corrected ? ` on the corrected ${lastKnown.name} figure` : ''}.`;
}

function events(year) {
  const lines = [];
  const of = (form) => year.filings.filter((r) => r.form === form);

  for (const r of of('Incorporation')) {
    const with_ = isNumber(r.raw.capital_inr) ? ` with ${money(rupees(r.raw.capital_inr))} capital` : '';
    if (r.date) lines.push(`Set up on ${longDate(r.date)}${with_}.`);
    const names = Array.isArray(r.raw.directors) ? r.raw.directors.filter((n) => typeof n === 'string' && n) : [];
    if (names.length) lines.push(`${plural(names.length, 'Director')}: ${list(names, 4)}.`);
  }
  for (const r of of('Share allotment')) {
    const raised = money(rupees(r.raw.raised_inr));
    const shares = isNumber(r.raw.shares) ? `${r.raw.shares.toLocaleString('en-IN')} new shares` : 'new shares';
    lines.push(raised ? `Raised ${raised} by issuing ${shares}.` : `Issued ${shares}.`);
  }
  for (const r of of('Loan registered')) {
    lines.push(`Loan of ${money(rupees(r.raw.amount_inr)) || 'an unreadable amount'}${r.raw.lender ? ` from ${r.raw.lender}` : ''} registered.`);
  }
  for (const r of of('Loan repaid')) {
    lines.push(`Loan of ${money(rupees(r.raw.amount_inr)) || 'an unreadable amount'}${r.raw.lender ? ` from ${r.raw.lender}` : ''} repaid.`);
  }

  const left = of('Director left').map((r) => r.raw.name).filter(Boolean);
  const joined = of('Director joined').map((r) => r.raw.name).filter(Boolean);
  const people = [];
  if (left.length) people.push(`${list(left, 4)} ${plural(left.length, 'leaves', 'leave')}`);
  if (joined.length) people.push(`${list(joined, 4)} ${plural(joined.length, 'joins', 'join')}`);
  if (people.length) lines.push(`${people.join(' and ')} as ${plural(Math.max(left.length, joined.length), 'director')}.`);

  for (const r of of('Annual return')) {
    if (isNumber(r.raw.shareholders)) {
      lines.push(`${r.raw.shareholders} ${plural(r.raw.shareholders, 'shareholder')} on record.`);
    }
  }
  return lines;
}
