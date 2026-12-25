# Company story

One page that turns a company's filings into a story a business owner can read in about a minute: what happened each year, how revenue and profit changed, and what was wrong in the data.

**Live page: https://vaibhavbutul-work.github.io/company-story/**

Video: https://youtu.be/ma8JbDVi8_8

AI chats: see the ai-chats folder

The company, Tarangini Packaging Private Limited, and every figure are made up. This is a take-home task for FileSure, not an official FileSure page.

<p>
  <img src="docs/laptop.png" width="620" alt="The page on a laptop. The headline says sales grew 11.7 times in seven years, from ₹96.4 lakh to ₹11.25 crore, with four key facts below it.">
  <img src="docs/phone.png" width="190" alt="The same page on a phone, with its own layout and a menu at the bottom.">
</p>

## What is on the page

1. **Story line and key facts:** the growth in one sentence, then revenue, profit, start date and the number of data problems.
2. **Year by year:** one short entry for each year. The year with no accounts keeps its place.
3. **Revenue and profit:** two charts and a table with the filing ID behind every figure.
4. **Problems in the data:** what the file says, why it is a problem and what we did.
5. **Original filings:** all 19 records exactly as filed. Every filing ID on the page jumps to its record here.

Phones get their own design, with swipe cards, sideways bars and a menu at the bottom. The page picks the design from the screen width.

## Problems found in the data

| Filing | Problem | What the page does |
|---|---|---|
| S1239 | 2023-24 accounts say lakhs, but only crores fits the years around them | Corrects the unit and shows the original value |
| S1190, S1102 | A loan is repaid about seven months before it is registered | Keeps the date as filed and puts it in no year |
| None | No accounts for 2020-21 | Leaves the year empty, with the label "No accounts" |
| S1166, S1171 | Two sets of accounts for 2021-22 | Uses S1171, filed later and marked "Revised" |
| S1081 | Listed twice, with the date written two ways | Counts it once and still shows both entries |
| None | Annual returns missing for five years | Lists the years |

## Rules for the data

- The source file, `data/filings.json`, is never changed.
- A missing number stays missing. It is never guessed.
- **Only a unit can be corrected**, and only when exactly one other unit fits the years before and after. The page finds these cases by rule. No filing ID is written in the code.
- **A jump of more than 10 times** that is not corrected gets a "Doubtful" warning, and the headline does not use that year.
- Growth measured against a corrected year says so.

The full rules, the reason for each decision and the final figures are in [decisions.md](decisions.md). The page design is in [plan.md](plan.md).

## Try it with other data

The same links are at the bottom of the page.

| Data | What it shows |
|---|---|
| [Empty file](https://vaibhavbutul-work.github.io/company-story/?data=empty) | A company with no filings |
| [Broken file](https://vaibhavbutul-work.github.io/company-story/?data=broken) | A damaged file, with a "Try again" button |
| [One bad record](https://vaibhavbutul-work.github.io/company-story/?data=record) | One unreadable filing. The rest of the story still shows |
| [Big jump](https://vaibhavbutul-work.github.io/company-story/?data=jump) | Two doubtful years, left out of the headline |
| [Very long](https://vaibhavbutul-work.github.io/company-story/?data=long) | 83 filings over 41 years, with very long names |

## Run it on your computer

The page is plain HTML, CSS and JavaScript. There is nothing to install or build, but it needs a small local server, because browsers don't let a page opened straight from a folder load its data file.

With [Python](https://www.python.org/) installed, run this in the project folder:

```
python -m http.server 4173
```

Then open http://localhost:4173.

To run the 28 tests, you need [Node.js](https://nodejs.org/):

```
npm test
```

To use another company's filings, replace `data/filings.json` with a file in the same format.

## Files

| Path | What it does |
|---|---|
| `index.html` | The page shell: header, menu, loading state and footer |
| `css/styles.css` | Phone design first, then the laptop design from 768px |
| `js/checks.js` | Reads the filings, finds the problems and applies the rules |
| `js/story.js` | Turns the checked years into sentences |
| `js/charts.js` | The charts and the revenue and profit table |
| `js/format.js` | How amounts, dates and lists are written |
| `js/dom.js` | Small helpers that build the page |
| `js/app.js` | Loads the file and puts the sections together |
| `data/` | The source file, and the test data in `data/samples/` |
| `tests/` | Tests for the data rules, the figures and the wording |

## Known limits

- Checked in Microsoft Edge at widths from 320 to 1920 px, and on a real Android phone. Safari and Firefox are still not checked.
- The S1239 correction is our reading, based on the years around it. The file itself does not confirm it.
- The font, Geist, loads from Google Fonts. Without it, the page uses the device's own font.
