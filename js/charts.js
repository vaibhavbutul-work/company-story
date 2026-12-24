// Revenue and profit, drawn two ways:
//   laptop: two upright bar charts side by side, linked by year
//   phone:  sideways bars with the amount beside each one, one chart at a time

import { h, pill, hidden } from './dom.js';
import { money, axisMoney, filedNumber } from './format.js';
import { filedFigures, filedUnitText } from './checks.js';
import { changeText } from './story.js';

const METRICS = [
  { key: 'revenue', name: 'Revenue' },
  { key: 'profit', name: 'Profit' },
];

export const hasNumbers = (story) => story.years.some((y) => y.revenue !== null || y.profit !== null);

// Only the years from the first accounts to the last. A gap in between stays.
export function chartYears(story) {
  const first = story.years.findIndex((y) => y.accounts);
  const last = story.years.findLastIndex
    ? story.years.findLastIndex((y) => y.accounts)
    : story.years.length - 1 - [...story.years].reverse().findIndex((y) => y.accounts);
  return first === -1 ? [] : story.years.slice(first, last + 1);
}

const emptyLabel = (year) => (year.accounts ? 'Not readable' : 'No accounts');

function scale(years, key) {
  const values = years.map((y) => y[key]).filter((v) => v !== null);
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const range = top - bottom || 1;
  const rough = range / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough);
  const high = top + range * 0.12;
  const low = bottom < 0 ? bottom - range * 0.12 : 0;
  const ticks = [];
  for (let t = Math.ceil(low / step) * step; t <= high; t += step) ticks.push(Math.abs(t) < step / 1000 ? 0 : t);
  return { ticks, at: (v) => ((high - v) / (high - low)) * 100 };
}

// ---------- Laptop ----------

export function wideCharts(story) {
  const years = chartYears(story);
  const latest = years.length - 1;
  let pinned = latest;
  const charts = METRICS.map((metric) => buildChart(years, metric, {
    show: (i) => showAll(i),
    leave: () => showAll(pinned),
    pin: (i) => { pinned = i; showAll(i); },
  }));
  function showAll(i) { charts.forEach((c) => c.show(i)); }
  showAll(latest);
  const el = h('div', { class: 'charts' }, charts.map((c) => c.el));
  // Long histories scroll inside the chart. Start at the latest year.
  el.settle = () => charts.forEach((c) => { c.scroller.scrollLeft = c.scroller.scrollWidth; });
  return el;
}

function buildChart(years, { key, name }, { show, leave, pin }) {
  const { ticks, at } = scale(years, key);
  const zero = at(0);
  const value = h('div', { class: 'chart__value' });
  const sub = h('div', { class: 'chart__sub' });

  const columns = years.map((year, i) => {
    const v = year[key];
    const note = year.corrected ? ', unit corrected' : year.doubt[key] ? ', doubtful' : '';
    const labelled = v !== null && (i === years.length - 1 || year.corrected || year.doubt[key] || (key === 'profit' && v < 0));
    const mark = v === null
      ? h('span', { class: 'gap' }, h('span', {}, emptyLabel(year)))
      : h('span', {
        class: `bar${v < 0 ? ' bar--loss' : ''}${year.doubt[key] ? ' bar--doubt' : year.corrected ? ' bar--unsure' : ''}`,
        style: { top: `${Math.min(at(v), zero)}%`, height: `${Math.abs(at(v) - zero)}%` },
      }, labelled ? h('span', { class: 'bar__label' }, money(v)) : null);
    return h('button', {
      class: 'col',
      type: 'button',
      tabindex: i === years.length - 1 ? '0' : '-1',
      'aria-label': `${year.name}: ${v === null ? emptyLabel(year).toLowerCase() : `${name.toLowerCase()} ${money(v)}`}${note}`,
      onpointerenter: (e) => { if (e.pointerType === 'mouse') show(i); },
      onfocus: () => show(i),
      onclick: () => pin(i),
      onkeydown: (e) => {
        const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: years.length - 1 }[e.key];
        if (to === undefined || !columns[to]) return;
        e.preventDefault();
        columns[to].focus();
      },
    },
    h('span', { class: 'col__plot' }, mark),
    h('span', { class: 'col__year', 'aria-hidden': 'true' },
      h('span', { class: 'full' }, year.name), h('span', { class: 'short' }, year.name.slice(2))));
  });

  const scroller = h('div', { class: 'chart__scroll' },
    h('div', { class: `cols${years.length > 9 ? ' cols--many' : ''}`, role: 'group', 'aria-label': `${name} by year. Use the left and right arrow keys.` },
      h('div', { class: 'grid', 'aria-hidden': 'true' },
        ticks.map((t) => h('span', { class: `grid__line${t === 0 ? ' grid__line--zero' : ''}`, style: { top: `${at(t)}%` } }))),
      columns));

  const keyRow = [
    key === 'profit' && years.some((y) => y.profit < 0) ? h('span', {}, h('i', { class: 'swatch swatch--loss' }), 'Loss') : null,
    years.some((y) => y.corrected) ? h('span', {}, h('i', { class: 'swatch swatch--unsure' }), 'Unit corrected') : null,
    years.some((y) => y.doubt[key]) ? h('span', {}, h('i', { class: 'swatch swatch--doubt' }), 'Doubtful') : null,
  ].filter(Boolean);

  const el = h('figure', { class: `chart chart--${key}`, onpointerleave: leave },
    h('figcaption', {},
      h('div', { class: 'chart__name' }, h('i', { class: 'swatch' }), name),
      h('div', { 'aria-live': 'polite' }, value, sub)),
    h('div', { class: 'chart__body' },
      h('div', { class: 'axis', 'aria-hidden': 'true' },
        ticks.map((t) => h('span', { style: { top: `${at(t)}%` } }, axisMoney(t)))),
      scroller),
    keyRow.length ? h('div', { class: 'chart__key' }, keyRow) : null);

  return {
    el,
    scroller,
    show(i) {
      const year = years[i];
      columns.forEach((c, n) => {
        c.classList.toggle('is-on', n === i);
        c.tabIndex = n === i ? 0 : -1;
      });
      value.textContent = year[key] === null ? emptyLabel(year) : money(year[key]);
      value.classList.toggle('is-loss', year[key] < 0);
      const filed = year.corrected ? `Filed as ${filedNumber(year.accounts.raw[key])} ${filedUnitText(year.accounts)}` : '';
      sub.textContent = [year.name, changeText(years, i, key), filed].filter(Boolean).join(' · ');
    },
  };
}

// ---------- Phone ----------

export function phoneBars(story, idLink) {
  const all = chartYears(story);
  const LIMIT = 12;
  let metric = METRICS[0];
  let open = all.length <= LIMIT;
  const holder = h('div');
  const buttons = METRICS.map((m) => h('button', {
    type: 'button', class: 'switch__item', onclick: () => { metric = m; draw(); },
  }, m.name));

  function draw() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(METRICS[i] === metric)));
    const years = open ? all : all.slice(-LIMIT);
    const values = all.map((y) => y[metric.key]).filter((v) => v !== null);
    const top = Math.max(0, ...values);
    const bottom = Math.min(0, ...values);
    const range = top - bottom || 1;
    const zero = (-bottom / range) * 100;

    holder.replaceChildren(
      open ? '' : h('button', { type: 'button', class: 'more', onclick: () => { open = true; draw(); } }, `Show all ${all.length} years`),
      h('ol', { class: `hbars hbars--${metric.key}` }, years.map((year) => {
        const v = year[metric.key];
        const name = h('div', { class: 'hbar__year' }, h('span', {}, year.name), year.accounts ? idLink(year.accounts) : null);
        if (v === null) {
          return h('li', { class: 'hbar' }, name, h('div', { class: 'hbar__gap' }, emptyLabel(year)));
        }
        const width = (Math.abs(v) / range) * 100;
        const doubt = year.doubt[metric.key];
        return h('li', { class: 'hbar' }, name,
          h('div', { class: 'hbar__track', 'aria-hidden': 'true' },
            h('span', {
              class: `hbar__bar${v < 0 ? ' hbar__bar--loss' : ''}${doubt ? ' hbar__bar--doubt' : year.corrected ? ' hbar__bar--unsure' : ''}`,
              style: { left: `${v < 0 ? zero - width : zero}%`, width: `${width}%` },
            }),
            bottom < 0 ? h('span', { class: 'hbar__zero', style: { left: `${zero}%` } }) : null),
          h('div', { class: `hbar__value${v < 0 ? ' is-loss' : ''}` }, money(v, { exact: true })),
          doubt || year.corrected ? h('div', { class: 'hbar__note' }, [
            year.corrected ? `Unit corrected. Filed as ${filedNumber(year.accounts.raw[metric.key])} ${filedUnitText(year.accounts)}.` : '',
            doubt ? `Doubtful.${year.corrected ? '' : ' Shown as filed.'}` : '',
          ].filter(Boolean).join(' ')) : null);
      })));
  }
  draw();
  return h('div', { class: 'phone-bars' }, h('div', { class: 'switch', role: 'group', 'aria-label': 'Choose a chart' }, buttons), holder);
}

// ---------- Table ----------

export function moneyTable(story, idLink) {
  const years = chartYears(story);
  const cell = (v) => h('td', { class: `num${v !== null && v < 0 ? ' is-loss' : ''}` }, v === null ? hidden('None') : money(v, { exact: true }));
  return h('div', { class: 'table-card money-table' },
    h('table', {},
      h('caption', { class: 'sr' }, 'Revenue and profit by year, with filing IDs'),
      h('thead', {}, h('tr', {},
        ['Year', 'Revenue', 'Profit', 'Filing ID', 'As filed', 'Status'].map((t, i) => h('th', { scope: 'col', class: i === 1 || i === 2 ? 'num' : '' }, t)))),
      h('tbody', {}, years.map((y) => (y.accounts
        ? h('tr', {},
          h('th', { scope: 'row' }, y.name), cell(y.revenue), cell(y.profit),
          h('td', {}, idLink(y.accounts)),
          h('td', { class: 'muted' }, filedFigures(y.accounts).replace(/^r/, 'R')),
          h('td', {}, h('div', { class: 'pills' }, status(y))))
        : h('tr', { class: 'is-gap' },
          h('th', { scope: 'row' }, y.name),
          h('td', { colspan: '5' }, 'No accounts in the file')))))));
}

function status(y) {
  const out = [];
  if (y.corrected) out.push(pill('Unit corrected', 'warn'));
  if (y.doubt.revenue) out.push(pill('Doubtful', 'warn'));
  else if (y.doubt.profit) out.push(pill('Profit doubtful', 'warn'));
  if (y.accounts.replaces) out.push(pill(`Replaces ${y.accounts.replaces.map((r) => r.id).join(', ')}`));
  if (y.accounts.tags.includes('Listed twice')) out.push(pill('Listed twice, counted once'));
  if (y.accounts.faults.length) out.push(pill('Not fully readable', 'warn'));
  if (y.part) out.push(pill('Part year'));
  if (y.profit !== null && y.profit < 0) out.push(pill('Loss', 'loss'));
  return out.length ? out : h('span', { class: 'muted' }, 'As filed');
}
