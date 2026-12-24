// Small helpers to build the page. Text from the file is always added as text,
// never as HTML, so nothing inside the data can run on the page.

// "2023-24", "2020-01-20", "₹47.3 L" and "₹47.3 lakh" must not break over two lines.
// The result is always one element, so it stays one item inside a flex row.
const WHOLE = /(\d{4}-\d\d(?:-\d\d)?(?!\d)|[−-]?₹[\d,.]*\d(?: (?:crore|lakh|Cr|L)(?![a-z]))?)/;
function tidy(child) {
  if (typeof child !== 'string' || !WHOLE.test(child)) return child;
  const span = document.createElement('span');
  const parts = child.split(WHOLE);
  if (parts.length === 3 && !parts[0] && !parts[2]) {
    span.className = 'whole';
    span.textContent = child;
    return span;
  }
  parts.forEach((part, i) => {
    if (i % 2 === 0) { span.append(part); return; }
    const whole = document.createElement('span');
    whole.className = 'whole';
    whole.textContent = part;
    span.append(whole);
  });
  return span;
}

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'style') for (const [name, v] of Object.entries(value)) el.style.setProperty(name, v);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== '').map(tidy));
  return el;
}

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

export const pill = (text, tone = 'plain') => h('span', { class: `pill pill--${tone}` }, text);
export const hidden = (text) => h('span', { class: 'sr' }, text);

// The one place that decides phone or laptop. The same number is in styles.css.
export const laptop = window.matchMedia('(min-width: 768px)');
export const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
