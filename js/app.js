// Loads the filings and builds the page, section by section.

import { h, icon, pill, hidden, laptop, calm } from './dom.js';
import { money, monthYear, longDate, filedNumber, list, plural } from './format.js';
import { readFilings, rupees, isNumber } from './checks.js';
import { storyLine, yearStory, changeText } from './story.js';
import { hasNumbers, wideCharts, phoneBars, moneyTable } from './charts.js';

const FILES = {
  main: { path: 'data/filings.json' },
  empty: { path: 'data/samples/empty.json', name: 'Empty file' },
  broken: { path: 'data/samples/broken.json', name: 'Broken file' },
  record: { path: 'data/samples/one-bad-record.json', name: 'One bad record' },
  jump: { path: 'data/samples/big-jump.json', name: 'Big jump' },
  long: { path: 'data/samples/very-long.json', name: 'Very long' },
};

const main = document.getElementById('main');
const asked = new URLSearchParams(location.search).get('data');
const file = FILES[asked] ? asked : 'main';

// Things that must redraw when the screen changes between phone and laptop.
const onLayout = [];
laptop.addEventListener('change', () => onLayout.forEach((fn) => fn()));

// ---------- Loading ----------

async function getData(path) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  let response;
  try {
    response = await fetch(path, { signal: stop.signal, cache: 'no-cache' });
  } catch {
    throw Object.assign(new Error('No answer'), { kind: 'network' });
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw Object.assign(new Error('Not found'), { kind: 'network' });
  try {
    return JSON.parse(await response.text());
  } catch {
    throw Object.assign(new Error('Not JSON'), { kind: 'broken' });
  }
}

async function start() {
  onLayout.length = 0;
  main.setAttribute('aria-busy', 'true');
  markSample();
  try {
    const story = readFilings(await getData(FILES[file].path));
    if (story.records.length) showStory(story);
    else showMessage(EMPTY(story.company), 'empty');
  } catch (error) {
    if (!error.kind) console.error(error);
    showMessage(ERRORS[error.kind] ?? ERRORS.other, 'error');
  }
  main.removeAttribute('aria-busy');
}

function markSample() {
  for (const link of document.querySelectorAll('[data-sample]')) {
    if (link.dataset.sample === file) link.setAttribute('aria-current', 'true');
  }
  if (file === 'main') return;
  const notice = document.getElementById('notice');
  notice.hidden = false;
  notice.querySelector('[data-name]').textContent = FILES[file].name;
}

// ---------- Empty and error messages ----------

const EMPTY = (company) => ({
  title: 'No filings to show yet',
  text: `${company === 'Unnamed company' ? 'This company' : company} has no filings in this file. When there is at least one, its story will appear here.`,
});

const ERRORS = {
  network: {
    title: 'We couldn’t open the filings',
    text: 'The file did not load. Check your internet connection, then try again.',
    retry: true,
  },
  broken: {
    title: 'This file is damaged',
    text: 'It opened, but part of it is cut off or mistyped, so we can’t read any filing in it. If you made this file, check that it is valid JSON.',
    retry: true,
  },
  shape: {
    title: 'This is not a filings file',
    text: 'It opened, but there is no list of filings inside.',
    retry: true,
  },
  other: {
    title: 'Something went wrong',
    text: 'The filings loaded, but we couldn’t build the page from them.',
    retry: true,
  },
};

function showMessage({ title, text, retry }, state) {
  document.body.dataset.state = state;
  document.title = title;
  main.replaceChildren(h('section', { class: 'message', role: state === 'error' ? 'alert' : null },
    h('span', { class: 'message__icon' }, icon(state === 'error' ? 'alert' : 'file')),
    h('h1', {}, title),
    h('p', {}, text),
    h('div', { class: 'message__actions' },
      retry ? h('button', { type: 'button', class: 'button', onclick: start }, 'Try again') : null,
      file !== 'main' ? h('a', { class: 'button button--plain', href: './' }, 'Back to the real story') : null)));
}

// ---------- The page ----------

function showStory(story) {
  document.body.dataset.state = 'ready';
  document.title = `${story.company}: company story`;
  const filings = filingsSection(story);
  const idLink = makeIdLink(story, filings.reveal);

  main.replaceChildren(
    opening(story),
    yearsSection(story, idLink),
    moneySection(story, idLink),
    problemsSection(story, idLink),
    filings.el,
  );
  onLayout.forEach((fn) => fn());
  main.querySelector('.charts')?.settle();
  followMenu();

  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (target) target.scrollIntoView();
}

// Every filing ID on the page jumps to its record in "Original filings".
function makeIdLink(story, reveal) {
  return (record, label = record.id) => h('a', {
    class: 'id',
    href: `#record-${record.index}`,
    onclick: (e) => { e.preventDefault(); reveal(record); },
  }, hidden('Filing '), label || `Record ${record.index + 1}`);
}

const findById = (story, id) => story.records.find((r) => r.id === id);

function heading(id, title, text) {
  return h('div', { class: 'section__head' }, h('h2', { id: `${id}-title` }, title), text ? h('p', {}, text) : null);
}

// 1. Story line and key facts

function opening(story) {
  const line = storyLine(story);
  const last = story.years.filter((y) => y.accounts).at(-1);
  const start = story.incorporation;

  const move = (key) => changeText(story.years, story.years.indexOf(last), key);
  const doubt = (key) => (last.doubt[key] ? 'fact--doubt' : '');
  const fact = (label, value, sub, extra = '') => h('div', { class: `fact ${extra}` },
    h('dt', {}, label), h('dd', {}, h('span', { class: 'fact__value' }, value), sub ? h('span', { class: 'fact__sub' }, sub) : null));

  const count = story.problems.length;
  return h('section', { class: 'opening', id: 'story' },
    h('div', { class: 'wrap' },
      h('p', { class: 'opening__company' }, h('span', {}, story.company), pill('Made-up company')),
      h('h1', {}, h('em', {}, line.lead), line.rest),
      line.note ? h('p', { class: 'opening__note' }, line.note) : null,
      h('div', { class: 'facts' },
        h('dl', {},
          last ? fact(`Revenue ${last.name}`, money(last.revenue) || 'Not readable', move('revenue'), doubt('revenue')) : null,
          last ? fact(`Profit ${last.name}`, money(last.profit) || 'Not readable', move('profit'), doubt('profit')) : null,
          start?.date ? fact('Started', monthYear(start.date), isNumber(start.raw.capital_inr) ? `With ${money(rupees(start.raw.capital_inr))} capital` : '') : null),
        h('a', { class: `fact fact--problems${count ? '' : ' fact--clear'}`, href: '#problems' },
          h('span', { class: 'fact__label' }, 'Data problems'),
          h('span', { class: 'fact__value' }, count ? `${count} found` : 'None found'),
          h('span', { class: 'fact__sub' }, 'See what we did'),
          icon('right')))));
}

// 2. Year by year

function yearsSection(story, idLink) {
  const LIMIT = 12;
  const cards = story.years.map((year, i) => yearCard(story, year, i, idLink));
  const track = h('ol', { class: 'years', 'aria-labelledby': 'years-title' }, cards);
  const count = h('span', { class: 'steps__count', 'aria-live': 'polite' });
  const back = h('button', { type: 'button', class: 'round', 'aria-label': 'Earlier year', onclick: () => go(-1) }, icon('left'));
  const next = h('button', { type: 'button', class: 'round', 'aria-label': 'Later year', onclick: () => go(1) }, icon('right'));
  let at = 0;      // the card in the middle now
  let aim = null;  // the card an arrow is moving to, so quick taps add up

  const middle = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
  function update() {
    const centre = middle(track);
    at = cards.reduce((best, card, i) => (Math.abs(middle(card) - centre) < Math.abs(middle(cards[best]) - centre) ? i : best), 0);
    if (at === aim) aim = null;
    count.textContent = `${at + 1} of ${cards.length}`;
    back.disabled = at === 0;
    next.disabled = at === cards.length - 1;
  }
  function go(step) {
    aim = Math.min(cards.length - 1, Math.max(0, (aim ?? at) + step));
    track.scrollBy({ left: middle(cards[aim]) - middle(track), behavior: calm.matches ? 'auto' : 'smooth' });
  }
  track.addEventListener('pointerdown', () => { aim = null; });
  let waiting = false;
  track.addEventListener('scroll', () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; update(); });
  }, { passive: true });

  // Laptop only: a very long history starts folded.
  const more = cards.length > LIMIT ? h('button', {
    type: 'button',
    class: 'more more--laptop',
    onclick: () => { track.classList.remove('is-folded'); more.remove(); },
  }, `Show all ${cards.length} years`) : null;
  if (more) track.classList.add('is-folded');

  const sync = () => {
    if (laptop.matches) track.removeAttribute('tabindex');
    else track.setAttribute('tabindex', '0');
    if (cards.length) update();
  };
  onLayout.push(sync);

  return h('section', { class: 'section', id: 'years', 'aria-labelledby': 'years-title' },
    h('div', { class: 'wrap' },
      heading('years', 'Year by year', 'Each year runs from April to March. Events sit in the year they were filed.'),
      cards.length
        ? [
          h('div', { class: 'years-head', 'aria-hidden': 'true' },
            ['Year', 'What happened', 'Revenue', 'Profit', 'Filings'].map((t) => h('span', {}, t))),
          track,
          cards.length > 1 ? h('div', { class: 'steps' }, back, count, next) : null,
          more,
        ]
        : h('p', { class: 'nothing' }, 'No filing in this file has a year or date we can read.'),
      undatedNotes(story, idLink)));
}

function yearCard(story, year, index, idLink) {
  const { title, lines, pills } = yearStory(story, index);
  const amount = (key, name) => {
    const v = year[key];
    const loss = v !== null && v < 0;
    return h('div', { class: `year__amount${loss ? ' is-loss' : ''}` },
      h('dt', {}, h('span', { class: 'on-phone' }, loss ? 'Loss' : name), h('span', { class: 'sr on-laptop' }, name)),
      h('dd', {}, v === null
        ? h('span', { class: 'muted' }, year.accounts ? 'Not readable' : 'None')
        : [loss ? h('span', { class: 'on-laptop-inline' }, '−') : null, money(Math.abs(v))]));
  };
  const MAX = 6;
  return h('li', { class: `year${year.accounts ? '' : ' year--gap'}` },
    h('div', { class: 'year__name' }, year.name),
    h('div', { class: 'year__text' },
      h('h3', {}, title),
      lines.length ? h('p', {}, lines.join(' ')) : null,
      pills.length ? h('div', { class: 'pills' }, pills.map((p) => pill(p.text, p.tone))) : null),
    h('dl', { class: 'year__amounts' }, amount('revenue', 'Revenue'), amount('profit', 'Profit')),
    h('div', { class: 'year__ids' },
      year.filings.slice(0, MAX).map((r) => idLink(r)),
      year.filings.length > MAX ? h('span', { class: 'muted' }, `+${year.filings.length - MAX} more`) : null));
}

function undatedNotes(story, idLink) {
  const notes = story.undated.filter((r) => r.undated).map((r) => h('div', { class: 'note' },
    icon('clock'),
    h('div', {},
      h('h3', {}, 'Date unclear: a loan was repaid'),
      h('p', {}, `${money(rupees(r.raw.amount_inr))} was repaid to ${r.raw.lender}. The filing says ${longDate(r.date)}, but the loan was only registered on ${longDate(r.loan.date)}. So we have not put it in any year.`),
      r.clue ? h('p', { class: 'muted' }, r.clue) : null,
      h('div', { class: 'year__ids' }, idLink(r), idLink(r.loan)))));
  const lost = story.undated.filter((r) => !r.undated);
  if (lost.length) {
    notes.push(h('div', { class: 'note' }, icon('clock'),
      h('div', {},
        h('h3', {}, `${lost.length} ${plural(lost.length, 'filing')} with no year`),
        h('p', {}, 'The year or date can’t be read, so we have not put them in the story.'),
        h('div', { class: 'year__ids' }, lost.slice(0, 6).map((r) => idLink(r)), lost.length > 6 ? h('span', { class: 'muted' }, `+${lost.length - 6} more`) : null))));
  }
  return notes;
}

// 3. Revenue and profit

function moneySection(story, idLink) {
  return h('section', { class: 'section section--tint', id: 'money', 'aria-labelledby': 'money-title' },
    h('div', { class: 'wrap' },
      heading('money', 'Revenue and profit', 'Profit is shown as filed. The file does not say if it is before or after tax.'),
      hasNumbers(story)
        ? [wideCharts(story), phoneBars(story, idLink), moneyTable(story, idLink)]
        : h('p', { class: 'nothing' }, 'There are no readable accounts in this file, so there is nothing to chart.')));
}

// 4. Problems in the data

function problemsSection(story, idLink) {
  const LIMIT = 6;
  const { problems, fine } = story;
  const cards = problems.map((p, i) => problemCard(story, p, i, idLink));
  const grid = h('div', { class: 'problems' }, cards.slice(0, LIMIT));
  const more = cards.length > LIMIT ? h('button', {
    type: 'button',
    class: 'more',
    onclick: () => { grid.append(...cards.slice(LIMIT)); more.remove(); },
  }, `Show all ${cards.length} problems`) : null;

  // On a phone each problem opens with a tap. On a laptop they are all open.
  const sync = () => cards.forEach((card, i) => {
    const button = card.querySelector('button');
    button.disabled = laptop.matches;
    if (laptop.matches) button.removeAttribute('aria-expanded');
    else button.setAttribute('aria-expanded', String(card.classList.contains('is-open')));
    if (i === 0 && !laptop.matches && !sync.done) toggle(card, true);
    if (i === 0) sync.done = true;
  });
  onLayout.push(sync);

  return h('section', { class: 'section section--problems', id: 'problems', 'aria-labelledby': 'problems-title' },
    h('div', { class: 'wrap' },
      heading('problems', 'Problems in the data, and what we did',
        problems.length ? 'We only ever correct a unit, and only when one other unit fits the years around it. Numbers and dates stay as filed.' : ''),
      problems.length ? [grid, more] : h('p', { class: 'nothing' }, 'We checked every filing and found no problems.'),
      fine.length ? h('details', { class: 'fine' },
        h('summary', {}, h('span', {}, `${fine.length} ${plural(fine.length, 'thing')} that ${plural(fine.length, 'looks', 'look')} wrong but ${plural(fine.length, 'is', 'are')} probably fine`), icon('down')),
        h('ul', {}, fine.map((f) => h('li', {},
          h('h3', {}, f.title),
          h('p', {}, f.text),
          f.ids.length ? h('div', { class: 'year__ids' }, f.ids.map((id) => idLink(findById(story, id)))) : null)))) : null));
}

function toggle(card, open = !card.classList.contains('is-open')) {
  card.classList.toggle('is-open', open);
  card.querySelector('button').setAttribute('aria-expanded', String(open));
}

function problemCard(story, p, index, idLink) {
  const id = `problem-${index}`;
  const card = h('article', { class: 'problem' },
    h('h3', {}, h('button', { type: 'button', 'aria-controls': id, onclick: () => toggle(card) }, h('span', {}, p.title), icon('down'))),
    h('div', { class: 'problem__body', id },
      h('div', { class: 'year__ids' }, p.ids.map((x) => idLink(findById(story, x))), p.label ? pill(p.label, 'warn') : null),
      h('dl', {},
        [['The file says', p.says], ['Why it is a problem', p.why], ['What we did', p.did]]
          .map(([dt, dd]) => h('div', {}, h('dt', {}, dt), h('dd', {}, dd))))));
  return card;
}

// 5. Original filings

const GROUPS = [
  { name: 'All', test: () => true },
  { name: 'Accounts', test: (r) => r.form === 'Accounts' },
  { name: 'Annual returns', test: (r) => r.form === 'Annual return' },
  { name: 'Other forms', test: (r) => r.form !== 'Accounts' && r.form !== 'Annual return' },
  { name: 'With a problem', test: (r) => r.tags.length > 0 },
];

function filingsSection(story) {
  const { records } = story;
  let group = GROUPS[0];
  let open = false;
  const body = h('tbody', { role: 'rowgroup' });
  const more = h('button', { type: 'button', class: 'more', onclick: () => { open = true; draw(); } });
  const chips = GROUPS.map((g) => {
    const count = records.filter(g.test).length;
    return count ? h('button', { type: 'button', class: 'chip', onclick: () => { group = g; open = false; draw(); } }, `${g.name} ${count}`) : null;
  });

  function draw() {
    chips.forEach((c, i) => c?.setAttribute('aria-pressed', String(GROUPS[i] === group)));
    const rows = records.filter(group.test);
    const limit = laptop.matches ? 25 : 5;
    const shown = open || rows.length <= limit ? rows : rows.slice(0, limit);
    body.replaceChildren(...shown.map(filingRow));
    more.hidden = shown.length === rows.length;
    more.textContent = `Show all ${rows.length} filings`;
  }
  onLayout.push(draw);

  function reveal(record) {
    group = GROUPS[0];
    open = true;
    draw();
    const rows = records.filter((r) => r === record || (record.id && r.id === record.id))
      .map((r) => document.getElementById(`record-${r.index}`));
    rows.forEach((row) => row.classList.add('is-found'));
    setTimeout(() => rows.forEach((row) => row.classList.remove('is-found')), 4000);
    history.pushState(null, '', `#record-${record.index}`);
    rows[0].scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
    rows[0].focus({ preventScroll: true });
  }

  const el = h('section', { class: 'section', id: 'filings', 'aria-labelledby': 'filings-title' },
    h('div', { class: 'wrap' },
      heading('filings', 'Original filings', `All ${records.length} ${plural(records.length, 'record')} exactly as filed, in the same order as the file. Nothing here is corrected.`),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Choose which filings to show' }, chips),
      h('div', { class: 'table-card filings' },
        h('table', { role: 'table' },
          h('caption', { class: 'sr' }, 'Original filings'),
          h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' },
            ['Filing ID', 'Form', 'Filed on', 'Year', 'What it says', 'Our note'].map((t) => h('th', { scope: 'col', role: 'columnheader' }, t)))),
          body)),
      more));
  return { el, reveal };
}

function filingRow(r) {
  const raw = r.raw !== null && typeof r.raw === 'object' ? r.raw : {};
  const cell = (cls, ...content) => h('td', { role: 'cell', class: cls }, ...content);
  const shown = (v) => (v === null || v === undefined || v === '' ? h('span', { class: 'muted' }, 'None') : String(v));
  return h('tr', { role: 'row', id: `record-${r.index}`, tabindex: '-1' },
    cell('f-id', r.id || h('span', { class: 'muted' }, 'No ID')),
    cell('f-form', shown(raw.form)),
    cell('f-date', h('span', { class: 'on-phone muted' }, 'Filed '), shown(raw.filed)),
    cell('f-year', raw.financial_year ? shown(raw.financial_year) : [h('span', { class: 'on-phone muted' }, 'No year'), h('span', { class: 'on-laptop muted' }, 'None')]),
    cell('f-says', says(r)),
    cell('f-note', r.tags.length ? h('div', { class: 'pills' }, [...new Set(r.tags)].map((t) => pill(t, t === 'Revised' ? 'plain' : 'warn'))) : null));
}

// What the filing says, with the number and unit it was filed with.
function says(r) {
  const { raw } = r;
  if (r.unusable) return JSON.stringify(raw) ?? 'Nothing';
  const amount = (v) => (isNumber(v) ? `${filedNumber(v)} rupees` : 'amount not readable');
  const note = raw.note ? ` Marked "${raw.note}".` : '';
  const people = Array.isArray(raw.directors) ? list(raw.directors.map(String)) : '';
  switch (r.form) {
    case 'Accounts': return `Revenue ${filedNumber(raw.revenue ?? 'not given')}, profit ${filedNumber(raw.profit ?? 'not given')}, in ${raw.unit ?? 'an unknown unit'}.${note}`;
    case 'Annual return': return isNumber(raw.shareholders) ? `${raw.shareholders} ${plural(raw.shareholders, 'shareholder')}.${note}` : `Shareholders not readable.${note}`;
    case 'Incorporation': return `Capital ${amount(raw.capital_inr)}.${people ? ` Directors: ${people}.` : ''}${note}`;
    case 'Share allotment': return `${isNumber(raw.shares) ? filedNumber(raw.shares) : 'Unknown number of'} shares, raised ${amount(raw.raised_inr)}.${note}`;
    case 'Loan registered':
    case 'Loan repaid': return `${raw.lender ?? 'Lender not given'}, ${amount(raw.amount_inr)}.${note}`;
    case 'Director left':
    case 'Director joined': return `${raw.name ?? 'Name not given'}.${note}`;
    default: {
      const rest = Object.entries(raw).filter(([k]) => !['id', 'form', 'filed', 'financial_year'].includes(k));
      return rest.length ? rest.map(([k, v]) => `${k.replaceAll('_', ' ')}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ') : 'Nothing else in this filing.';
    }
  }
}

// ---------- Menu: shows which section you are in ----------

function followMenu() {
  const links = [...document.querySelectorAll('.menu a')];
  const owner = { story: 'story', years: 'story', money: 'money', problems: 'problems', filings: 'filings' };
  const watch = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of links) {
        if (link.hash === `#${owner[entry.target.id]}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const id of Object.keys(owner)) {
    const section = document.getElementById(id);
    if (section) watch.observe(section);
  }
}

start();
