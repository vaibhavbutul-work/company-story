# Data decisions

Company: Tarangini Packaging Private Limited (made up)
Source: `data/filings.json`, 19 records, 18 different filing IDs
Decided: 24 December 2026

## Rules

1. `data/filings.json` is never edited. Any correction is made on the page, not in the source file.
2. A missing number stays missing. It is never filled in, estimated or shown as zero.
3. When we correct something, the reader sees the original value next to it.
4. Every figure on the page shows its filing ID.
5. Only a unit can be corrected. The number, date, year and filing ID always stay as filed.
6. Corrections come from the unit rule below, never from a list of filing IDs.

## Unit rule

The page corrects the unit of an accounts filing only when all three are true:

1. There are accounts before it and after it to compare with (the nearest years in the file).
2. With the filed unit, revenue is more than 10 times smaller than both, or more than 10 times bigger than both.
3. Exactly one other unit (rupees, lakhs or crores) brings revenue within 3 times of both.

- When it applies: change the unit only, mark the year "Unit corrected" and show the original value beside it.
- After a correction, check all years again, so a wrong year does not make the years next to it look wrong.
- The first and last years have only one year to compare with, so they are never corrected. The jump rule below gives the warning.
- Units can be written as rupee, lakh, crore, with or without an s, in small or capital letters. Any other word is not guessed: the filing is listed as not readable.
- Tested on the file on 24 December 2026: it catches one filing, S1239, and crores is the only unit that fits.

## Jump rule

Added 24 December 2026. It runs after the unit rule.

- If a figure is more than 10 times bigger or smaller than in the nearest year before it, and we did not correct it, the page shows a warning. This covers revenue and profit.
- **Which year is doubtful:** the page trusts the longest row of years with no such jump inside it. The other years are marked "Doubtful". If two rows are equally long, we can't tell which is right, so both are doubtful.
- Sales that go to or from zero also get a warning. Profit that turns into a loss does not, because that is a normal event.
- Doubtful figures are shown as filed. They are never corrected.
- **The line at the top never uses a doubtful sales figure.** It says which years it left out. If no year can be trusted, it gives no number.
- Tested with S1266 changed to 11.246 / 1.023 lakhs (`data/samples/big-jump.json`): 2023-24 and 2024-25 are both marked, and the top line stops at 2022-23. The real file has no doubtful year.

## Problems and what we do

### S1239: 2023-24 accounts, wrong unit (corrected)

- **File says:** revenue 8.91 lakhs, profit 0.77 lakhs.
- **Problem:** the years on either side are 638 and 1,124.6 lakhs. In lakhs, sales would fall 98.6% and then grow 126 times.
- **Decision:** the numbers are right and the unit is wrong. The unit rule reads them as crores: revenue 8.91 crore (891 lakhs), profit 0.77 crore (77 lakhs).
- **On the page:** no gap. Use the corrected figures in the chart and in growth, mark the year as corrected, and show the original "8.91 lakhs / 0.77 lakhs".
- **Limit:** this is our correction, based on the years around it. The file itself does not confirm it.

### S1190: loan repaid before it was registered (year not fixed)

- **File says:** Rs 1.2 crore repaid to Sample Bank, filed 2019-06-30.
- **Problem:** S1102 registers a loan with the same bank and amount on 2020-01-20, about seven months later.
- **Clue:** the ID S1190 sits between S1171 (filed 2022-12-15) and S1204 (filed 2023-10-29), so it was probably filed around then.
- **Decision:** do not change the date and do not give it a new year.
- **On the page:** keep it out of the year-by-year order, in a "date unclear" note. Show the original date, why it can't be right, and the clue from the ID.
- **Limit:** the ID is only a clue. IDs do not always follow date order: S1129 (2021-01-12) comes before S1130 and S1131 (2020-12-02).

### 2020-21 accounts: missing (no filing ID)

- **Problem:** accounts go from 2019-20 (S1129) to 2021-22 (S1166).
- **Decision:** leave the year empty.
- **On the page:** keep the year's place in both charts, empty, with the label "No accounts" written on the chart itself. The story also says "No accounts in the file". Do not join the chart across it. Any comparison of 2019-20 with 2021-22 must say it covers two years.

### S1166 and S1171: two accounts for 2021-22

- **File says:** S1166 has 402.9 / 31.5 lakhs. S1171, filed later and marked "Revised", has 412.9 / 29.8 lakhs.
- **Decision:** use S1171. Never add the two together.
- **On the page:** show S1166 as the replaced version. Revenue went up 10 lakhs and profit went down 1.7 lakhs. The file gives no reason, so we don't suggest one.

### S1081: listed twice

- **File says:** identical 2018-19 accounts, one dated 29/10/2019 and one dated 2019-10-29.
- **Decision:** count it once, dated 29 October 2019.
- **On the page:** call it "Listed twice" (not "Filed twice"). Both entries stay visible in the original filings section.

### Annual returns: missing (no filing ID)

- **In the file:** 2016-17 (S1015), 2017-18 (S1043), 2022-23 (S1205).
- **Missing:** 2018-19, 2019-20, 2020-21, 2021-22, 2023-24. Also 2024-25, but the file does not say when it was made, so that one may not have been due yet.
- **Decision:** list the missing years.
- **On the page:** say "not in this file". Do not say the company failed to file.

## Looks like a problem, but probably fine

| Filing ID | What looks wrong | Decision |
|---|---|---|
| S1129 | 2019-20 accounts filed in January 2021 | Do not call it late. Covid extensions applied that year. |
| S1014, S1129 | Negative profit | Show as losses. Do not guess the cause. |
| S1014, S1204 | Units are rupees and crores | Convert, and write them the way described in "How amounts are written". |
| S1014 | Sales grow about 5 times the next year | Label 2016-17 as a part year: the company started on 11 July 2016. |
| S1130, S1131 | One director left and one joined on the same date | Show as one change, worded "filed on". The actual date is not given. |
| S1129, S1130, S1131 | IDs are not in date order | Sort by date, not by ID. |
| S1205 | Shareholders go from 2 to 5 | Say "5 by 2022-23". Do not say when or who. |
| No ID | No 2025-26 accounts | End the story at 2024-25. |

## Fine as filed

S1001, S1015, S1042, S1043, S1077, S1102, S1205 (the return itself), S1266.

## Wording

- Write "profit as filed". The file does not say if it is before or after tax.
- Write "capital" for S1001. The file does not say if it is authorised or paid-up.
- The file gives filing dates, not the dates things happened.

## How amounts are written

- Rs 1 crore and above in crores, 2 decimals: Rs 11.25 Cr, not Rs 1,124.6 L.
- Below Rs 1 crore in lakhs, 1 decimal: Rs 96.4 L.
- The headline writes the words in full: Rs 96.4 lakh, Rs 11.25 crore. Everywhere else the page uses L and Cr.
- The page uses the rupee sign. The original filings section keeps the filed number and unit.

## Page

**Story line** (first line on laptop and on phone, starts with growth):

> Sales grew 11.7x in seven years, from Rs 96.4 lakh to Rs 11.25 crore. Two losses (2016-17 and 2019-20) and one year with no accounts (2020-21).

It compares 2017-18, the first full year, with 2024-25. Neither figure is corrected.
The loss count covers every year on the page, also the short first year, so it matches the years below.

**Growth on 2023-24:** the 2024-25 growth (sales up 26.2%, profit up 32.9%) uses the corrected 2023-24 figures. The page says "on corrected 2023-24" each time.

**Section order** (confirmed 24 December 2026):

1. Story line and key facts
2. Year by year
3. Revenue and profit
4. Problems in the data
5. Original filings: all 19 records exactly as filed, including both S1081 entries and the replaced S1166

**Screens:** the page picks the layout by itself from the screen width, and changes if the screen is turned or resized. Under 768px it uses the phone design, from 768px the laptop design. The phone design is its own design, not the laptop page made narrower. Both have the same five sections and the same facts.

## Final figures for the page

| Year | Filing ID | As filed (revenue / profit) | Revenue shown | Profit shown | Status |
|---|---|---|---|---|---|
| 2016-17 | S1014 | 1,840,000 / -310,000 rupees | 18.4 L | -3.1 L | Part year, loss |
| 2017-18 | S1042 | 96.4 / 4.1 lakhs | 96.4 L | 4.1 L | As filed |
| 2018-19 | S1081 | 214.7 / 18.2 lakhs | 2.15 Cr | 18.2 L | Listed twice, counted once |
| 2019-20 | S1129 | 198.3 / -22.6 lakhs | 1.98 Cr | -22.6 L | Loss |
| 2020-21 | None | None | No accounts | No accounts | Not in the file |
| 2021-22 | S1171 | 412.9 / 29.8 lakhs | 4.13 Cr | 29.8 L | Revised, replaces S1166 |
| 2022-23 | S1204 | 6.38 / 0.54 crores | 6.38 Cr | 54.0 L | As filed |
| 2023-24 | S1239 | 8.91 / 0.77 **lakhs** | 8.91 Cr | 77.0 L | **Unit corrected to crores** |
| 2024-25 | S1266 | 1,124.6 / 102.3 lakhs | 11.25 Cr | 1.02 Cr | As filed |
