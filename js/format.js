// How amounts, dates and lists are written on the page.
// All money inside the app is held in lakhs of rupees.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export function word(n) {
  return WORDS[n] ?? String(n);
}

export function plural(n, one, many = `${one}s`) {
  return n === 1 ? one : many;
}

function group(n, min, max) {
  return n.toLocaleString('en-IN', { minimumFractionDigits: min, maximumFractionDigits: max });
}

// ₹1 crore and above in crores, below that in lakhs, below ₹1 lakh in rupees.
// `exact` keeps ".0" so columns of numbers line up.
// `words` writes "lakh" and "crore" in full, for the headline.
export function money(lakhs, { exact = false, words = false } = {}) {
  if (lakhs === null || lakhs === undefined) return '';
  const size = Math.abs(lakhs);
  const sign = lakhs < 0 ? '−' : '';
  if (size === 0) return '₹0';
  if (Math.round(size * 10) / 10 >= 100) return `${sign}₹${group(size / 100, 2, 2)} ${words ? 'crore' : 'Cr'}`;
  if (size >= 1) return `${sign}₹${group(size, exact ? 1 : 0, 1)} ${words ? 'lakh' : 'L'}`;
  return `${sign}₹${group(Math.round(size * 100000), 0, 0)}`;
}

// Short form for chart axes: "₹4 Cr", "₹50 L", "0".
export function axisMoney(lakhs) {
  if (lakhs === 0) return '0';
  const size = Math.abs(lakhs);
  const sign = lakhs < 0 ? '−' : '';
  if (size >= 100) return `${sign}₹${group(size / 100, 0, 2)} Cr`;
  if (size >= 1) return `${sign}₹${group(size, 0, 1)} L`;
  return `${sign}₹${group(size * 100000, 0, 0)}`;
}

// The number exactly as filed, only grouped so it can be read.
export function filedNumber(value) {
  return typeof value === 'number' ? group(value, 0, 20) : String(value);
}

export function percent(from, to) {
  return ((to - from) / Math.abs(from)) * 100;
}

export function percentText(p) {
  const size = Math.abs(p);
  return `${group(size, 0, 1)}%`;
}

export function times(ratio) {
  return group(ratio, 0, ratio >= 20 ? 0 : 1);
}

export function longDate(date) {
  return `${date.d} ${MONTHS[date.m - 1]} ${date.y}`;
}

export function monthYear(date) {
  return `${MONTHS[date.m - 1]} ${date.y}`;
}

export function list(items, max = Infinity) {
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`;
  if (shown.length < 2) return shown.join('');
  return `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
}
