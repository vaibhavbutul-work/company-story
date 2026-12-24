# Page plan

One page that tells a business owner the story of Tarangini Packaging Private Limited in about a minute.
The company and every figure are made up. Data decisions are in `decisions.md`.

## Sections, in this order

1. **Story line and key facts**
   - First line starts with growth: "Sales grew 11.7x in seven years, from Rs 96.4 lakh to Rs 11.25 crore."
   - Four facts: revenue, profit, start date, data problems found.
2. **Year by year**
   - One short entry per year with its filing IDs. 2020-21 stays, marked "No accounts in the file".
   - S1190 sits in a separate "date unclear" note, not in a year.
3. **Revenue and profit**
   - Bars, not lines, because a line would hide the missing year.
   - "No accounts" is written on the chart in the 2020-21 place.
   - Losses are red and go below the line. A corrected year has a dashed bar.
   - Full table with year, revenue, profit, filing ID and status.
4. **Problems in the data**
   - Each card says what the file says, why it is a problem and what we did.
   - Things that look wrong but are probably fine are folded below.
5. **Original filings**
   - All 19 records exactly as filed, in the file's own order, including both S1081 entries and the replaced S1166.
   - Every filing ID on the page jumps to its record here.

The footer says the company is made up, links to the source file and has "Try other data".

## Laptop design (768px and wider)

- Menu at the top.
- Years as rows with revenue and profit in columns.
- Revenue and profit charts side by side. Pointing at a year shows it in both.
- Problems as a grid of cards. Filings as a table.

## Phone design (under 768px)

Its own design, not the laptop page made narrower.

- Bar at the bottom to move between sections.
- One year per card: swipe or use the arrows.
- Sideways bars with the amount beside each one, and a Revenue / Profit switch.
- Problems open when tapped. Filings are cards.
- Nothing scrolls sideways except the year cards.

The page picks the design by itself from the screen width, and changes if the screen is turned or resized.

## Look: matches filesure.in

| Item | Value |
|---|---|
| Font | Geist |
| Main colour | Lavender #a860b9; darker #864d94 for small text, because it is easier to read |
| Headings | Navy #192839 |
| Data problems | Rust #864606 on cream #fff6ed |
| Profit, loss | Green #1f8a5b, red #b42318 |
| Cards | White, #e5e7eb border, 14px corners |
| Footer | #0a0d12 |

No FileSure logo and no "Get Started" button, so nobody mistakes it for an official FileSure page.

## Empty, wrong or very long data

| Data | What the page shows |
|---|---|
| No filings | "No filings to show yet" |
| Broken or missing file | What went wrong, in plain words, and a "Try again" button |
| One bad record | Everything else still shows; the bad record is listed as a problem |
| A jump of more than 10 times | A "Doubtful" warning; the top line does not use that year |
| Very long | Long names wrap; long lists get "Show more" |

## Tech

- Plain HTML, CSS and JavaScript. Nothing to install or build. Works on GitHub Pages.
- The page finds the problems by itself, using rules. No filing ID is written into the code.
- Only a unit can be corrected, and only by the unit rule in `decisions.md`.

## Build order

1. Data checks, with tests
2. Story line, facts and years
3. Charts and table
4. Problems and original filings
5. Phone design
6. Empty, broken and very long data
7. Test on laptop and phone sizes
8. Put online (needs a public GitHub repository)
