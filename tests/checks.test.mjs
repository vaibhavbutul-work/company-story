// Run with:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFilings, parseDate, parseYear } from '../js/checks.js';
import { storyLine, yearStory, changeText } from '../js/story.js';
import { money } from '../js/format.js';

const url = new URL('../data/filings.json', import.meta.url);
const load = () => JSON.parse(readFileSync(url, 'utf8'));
const story = readFilings(load());
const year = (name) => story.years.find((y) => y.name === name);
const problem = (kind) => story.problems.filter((p) => p.kind === kind);

test('finds exactly six problems, in the agreed order', () => {
  assert.deepEqual(story.problems.map((p) => p.kind), ['unit', 'loan', 'missing', 'versions', 'copy', 'returns']);
});

test('figures match decisions.md', () => {
  const shown = story.years.map((y) => [y.name, y.accounts?.id ?? null, money(y.revenue, { exact: true }), money(y.profit, { exact: true })]);
  assert.deepEqual(shown, [
    ['2016-17', 'S1014', '₹18.4 L', '−₹3.1 L'],
    ['2017-18', 'S1042', '₹96.4 L', '₹4.1 L'],
    ['2018-19', 'S1081', '₹2.15 Cr', '₹18.2 L'],
    ['2019-20', 'S1129', '₹1.98 Cr', '−₹22.6 L'],
    ['2020-21', null, '', ''],
    ['2021-22', 'S1171', '₹4.13 Cr', '₹29.8 L'],
    ['2022-23', 'S1204', '₹6.38 Cr', '₹54.0 L'],
    ['2023-24', 'S1239', '₹8.91 Cr', '₹77.0 L'],
    ['2024-25', 'S1266', '₹11.25 Cr', '₹1.02 Cr'],
  ]);
});

test('unit rule changes the unit only, and only for one filing', () => {
  const changed = story.records.filter((r) => r.form === 'Accounts' && r.unit !== r.filedUnit);
  assert.equal(changed.length, 1);
  assert.equal(changed[0].id, 'S1239');
  assert.equal(changed[0].unit, 'crores');
  assert.deepEqual(changed[0].raw, load().filings.find((f) => f.id === 'S1239'));
});

test('unit rule does not depend on the filing ID', () => {
  const data = load();
  data.filings.find((f) => f.id === 'S1239').id = 'X9';
  const again = readFilings(data);
  assert.equal(again.years.find((y) => y.name === '2023-24').accounts.unit, 'crores');
});

test('no filing ID is written in the code', () => {
  for (const file of ['checks.js', 'story.js', 'format.js', 'app.js', 'charts.js']) {
    const code = readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(code, /S1\d{3}/, file);
  }
});

test('a wrong unit in the last year is marked, not corrected', () => {
  const data = load();
  data.filings.find((f) => f.id === 'S1266').unit = 'rupees';
  const again = readFilings(data);
  const last = again.years.at(-1);
  assert.equal(last.accounts.unit, 'rupees');
  assert.equal(last.doubt.revenue, true);
});

test('raw data is never changed', () => {
  const data = load();
  const before = JSON.stringify(data);
  readFilings(data);
  assert.equal(JSON.stringify(data), before);
});

test('2020-21 stays, with no numbers', () => {
  assert.equal(year('2020-21').accounts, null);
  assert.equal(year('2020-21').revenue, null);
  assert.equal(yearStory(story, 4).title, 'No accounts in the file');
});

test('S1081 is counted once and both entries stay', () => {
  assert.equal(problem('copy')[0].title, 'Listed twice');
  assert.equal(story.records.filter((r) => r.id === 'S1081').length, 2);
  assert.equal(year('2018-19').filings.filter((r) => r.id === 'S1081').length, 1);
});

test('the repaid loan is in no year', () => {
  assert.deepEqual(story.undated.map((r) => r.id), ['S1190']);
  assert.ok(story.years.every((y) => y.filings.every((r) => r.id !== 'S1190')));
  assert.match(problem('loan')[0].did, /S1171 .* S1204/);
});

test('the story line starts with growth', () => {
  const line = storyLine(story);
  assert.equal(line.lead + line.rest, 'Sales grew 11.7× in seven years, from ₹96.4 lakh to ₹11.25 crore.');
  assert.equal(line.note, 'Two losses (2016-17 and 2019-20) and one year with no accounts (2020-21).');
});

test('all 19 records are kept', () => {
  assert.equal(story.records.length, 19);
});

test('dates and years', () => {
  assert.equal(parseDate('29/10/2019').day, parseDate('2019-10-29').day);
  assert.equal(parseDate('2019-02-30'), null);
  assert.equal(parseDate(null), null);
  assert.equal(parseYear('2016-17'), 2016);
  assert.equal(parseYear('1999-00'), 1999);
  assert.equal(parseYear('2016-18'), null);
});

test('money is written in crores from 1 crore up', () => {
  assert.equal(money(1124.6), '₹11.25 Cr');
  assert.equal(money(99.99), '₹1.00 Cr');
  assert.equal(money(96.4), '₹96.4 L');
  assert.equal(money(45), '₹45 L');
  assert.equal(money(0.5), '₹50,000');
  assert.equal(money(-22.6), '−₹22.6 L');
  assert.equal(money(1124.6, { words: true }), '₹11.25 crore');
  assert.equal(money(96.4, { words: true }), '₹96.4 lakh');
  assert.equal(money(null), '');
});

test('bad input does not crash', () => {
  assert.throws(() => readFilings(null), { kind: 'shape' });
  assert.throws(() => readFilings({ company: 'A' }), { kind: 'shape' });
  assert.equal(readFilings({ filings: [] }).years.length, 0);
  const messy = readFilings({ filings: [null, 5, {}, { id: 'A1', form: 'Accounts', filed: 'soon', financial_year: '2020', unit: 'dollars', revenue: 'x' }] });
  assert.equal(messy.problems.length, 4);
  for (const s of [messy, readFilings({ filings: [] })]) assert.ok(storyLine(s).lead);
});

// ---------- Loss count ----------

test('the top line counts the same losses as the years below', () => {
  const below = story.years.filter((y) => y.profit < 0).map((y) => y.name);
  assert.deepEqual(below, ['2016-17', '2019-20']);
  assert.match(storyLine(story).note, /^Two losses \(2016-17 and 2019-20\)/);
});

// ---------- Jumps of more than 10 times ----------

// The real file with some filings changed.
function changed(edits) {
  const data = load();
  for (const [id, values] of Object.entries(edits)) Object.assign(data.filings.find((f) => f.id === id), values);
  return readFilings(data);
}
const named = (s, name) => s.years.find((y) => y.name === name);
const topLine = (s) => { const l = storyLine(s); return l.lead + l.rest; };

test('S1266 at 11.246 and 1.023 lakhs: both small years get a warning', () => {
  const s = changed({ S1266: { revenue: 11.246, profit: 1.023 } });
  assert.deepEqual(s.years.filter((y) => y.doubt.revenue).map((y) => y.name), ['2023-24', '2024-25']);
  const cards = s.problems.filter((p) => p.kind === 'doubt');
  assert.equal(cards.length, 1);
  assert.deepEqual(cards[0].ids, ['S1239', 'S1266']);
  for (const i of [7, 8]) {
    assert.equal(yearStory(s, i).title, 'Sales figure looks doubtful');
    assert.deepEqual(yearStory(s, i).pills.map((p) => p.text), ['Doubtful']);
  }
  assert.equal(changeText(s.years, 8, 'revenue'), 'Doubtful, see problems');
});

test('S1266 at 11.246 and 1.023 lakhs: the top line leaves both years out', () => {
  const s = changed({ S1266: { revenue: 11.246, profit: 1.023 } });
  assert.equal(topLine(s), 'Sales grew 6.6× in five years, from ₹96.4 lakh to ₹6.38 crore.');
  assert.match(storyLine(s).note, /^2023-24 and 2024-25 are left out here, because the sales figures look doubtful\./);
});

test('the "Big jump" sample is the real file with only S1266 changed', () => {
  const sample = JSON.parse(readFileSync(new URL('../data/samples/big-jump.json', import.meta.url), 'utf8'));
  const expected = load();
  Object.assign(expected.filings.find((f) => f.id === 'S1266'), { revenue: 11.246, profit: 1.023 });
  assert.deepEqual(sample, expected);
});

test('every jump we do not correct has a warning, whatever units are wrong', () => {
  const ids = ['S1014', 'S1042', 'S1081', 'S1129', 'S1171', 'S1204', 'S1239', 'S1266'];
  const units = ['rupees', 'lakhs', 'crores'];
  let jumps = 0;
  const check = (s, what) => {
    const known = s.years.filter((y) => y.revenue !== null);
    known.slice(1).forEach((now, i) => {
      const before = known[i];
      if (Math.max(now.revenue / before.revenue, before.revenue / now.revenue) <= 10.000001) return;
      jumps += 1;
      assert.ok(now.doubt.revenue || before.doubt.revenue, `${what}: ${before.name} to ${now.name}`);
    });
    const doubtful = known.filter((y) => y.doubt.revenue);
    const warned = s.problems.filter((p) => p.kind === 'doubt').flatMap((p) => p.ids);
    if (doubtful.length) assert.ok(warned.length, what);
    // The top line starts and ends on a trusted year, never on a doubtful one.
    const trusted = known.filter((y) => !y.doubt.revenue);
    if (trusted.length > 1) {
      const full = trusted.filter((y) => !y.part);
      const start = (full.length > 1 ? full : trusted)[0];
      assert.ok(topLine(s).endsWith(`from ${money(start.revenue, { words: true })} to ${money(trusted.at(-1).revenue, { words: true })}.`), what);
    }
  };
  for (const a of ids) {
    for (const b of ids) {
      for (const ua of units) {
        for (const ub of units) check(changed({ [a]: { unit: ua }, [b]: { unit: ub } }), `${a} ${ua}, ${b} ${ub}`);
      }
    }
  }
  assert.ok(jumps > 100, `only ${jumps} jumps were tried`);
});

test('two years that disagree: neither is trusted, and the top line gives no number', () => {
  const accounts = (id, year, revenue) => ({ id, form: 'Accounts', filed: `${year + 1}-10-30`, financial_year: `${year}-${String(year + 1).slice(2)}`, unit: 'lakhs', revenue, profit: 5 });
  const s = readFilings({ filings: [accounts('A1', 2020, 10), accounts('A2', 2021, 500)] });
  assert.ok(s.years.every((y) => y.doubt.revenue));
  assert.match(topLine(s), /^We can’t say how sales changed/);
  assert.doesNotMatch(topLine(s), /₹/);
});

test('exactly 10 times is not a jump, more than 10 times is', () => {
  const pair = (revenue) => readFilings({ filings: [
    { id: 'A1', form: 'Accounts', filed: '2021-10-30', financial_year: '2020-21', unit: 'lakhs', revenue: 10, profit: 1 },
    { id: 'A2', form: 'Accounts', filed: '2022-10-30', financial_year: '2021-22', unit: 'lakhs', revenue, profit: 1 },
  ] }).problems.filter((p) => p.kind === 'doubt').length;
  assert.equal(pair(100), 0);
  assert.equal(pair(100.1), 1);
});

test('a drop to zero sales and a jump in profit alone also get a warning', () => {
  const zero = changed({ S1266: { revenue: 0, profit: 0 } });
  assert.equal(named(zero, '2024-25').doubt.revenue, true);
  assert.doesNotMatch(topLine(zero), /₹0/);
  const profit = changed({ S1266: { profit: 1.023 } });
  assert.deepEqual(named(profit, '2024-25').doubt, { revenue: false, profit: true });
  assert.equal(topLine(profit), topLine(story));
});

test('the real file has no doubtful year', () => {
  assert.ok(story.years.every((y) => !y.doubt.revenue && !y.doubt.profit));
});

// ---------- Units ----------

test('lakh, crore, rupee and capital letters are read as units', () => {
  const plain = JSON.stringify(story.years.map((y) => [y.revenue, y.profit]));
  const spellings = [
    { rupees: 'rupee', lakhs: 'lakh', crores: 'crore' },
    { rupees: 'Rupees', lakhs: 'Lakhs', crores: 'Crores' },
    { rupees: 'RUPEE', lakhs: 'LAKH', crores: 'CRORE' },
    { rupees: ' Rupees ', lakhs: ' lakh', crores: 'Crore ' },
  ];
  for (const words of spellings) {
    const data = load();
    for (const f of data.filings) if (f.unit) f.unit = words[f.unit];
    const s = readFilings(data);
    assert.equal(JSON.stringify(s.years.map((y) => [y.revenue, y.profit])), plain, words.lakhs);
    assert.deepEqual(s.problems.map((p) => p.kind), story.problems.map((p) => p.kind), words.lakhs);
  }
});

test('the original unit word is shown as it was filed', () => {
  const s = changed({ S1239: { unit: 'Lakh' } });
  assert.match(yearStory(s, 7).lines[0], /^Filed as 8\.91 Lakh\. We read it as crores\./);
});

test('an unknown unit is still not guessed', () => {
  for (const unit of ['million', '', null, 5, 'constructor']) {
    const s = changed({ S1266: { unit } });
    assert.equal(named(s, '2024-25').revenue, null, String(unit));
    assert.ok(s.problems.some((p) => p.kind === 'unreadable'), String(unit));
  }
});

// ---------- Growth that uses a corrected year ----------

test('growth on 2023-24 says that year is corrected', () => {
  assert.equal(changeText(story.years, 8, 'revenue'), 'Up 26.2% on corrected 2023-24');
  assert.equal(changeText(story.years, 8, 'profit'), 'Up 32.9% on corrected 2023-24');
  assert.match(yearStory(story, 8).lines.join(' '), /Sales grow 26\.2% on the corrected 2023-24 figure\./);
  assert.equal(changeText(story.years, 6, 'revenue'), 'Up 54.5% on 2021-22');
});
