# Scoring method, version 1

Status: 2026-12-24, first version, not approved by the owner.

1. Two scorers look at the same screenshots separately and answer the questions in `signs.json` (yes, partial, no, unknown),
   with a place on the page and a short note. They are not told the style list or anyone's guess.
2. A sign is worth the mean of the two answers: yes 1, partial 0.5, no 0. Unknown is left out of the total.
   Signs under `measured` come from `measure.json`.
3. Each style in `style-list.vi.json` lists mandatory signs (2 points), common signs (1 point) and blockers (no points).
   Match = points earned / points of the signs that could be checked. Styles are scored independently.
4. Result: *clear* = every mandatory sign present (0.75 or more), at least half of the common points, no blocker.
   *Leaning* = every mandatory sign at least partly there, 50% or more, no blocker, and the highest score of the site. Otherwise *no distinct style*.

## Why these choices

- 2 to 1: a page without a mandatory sign is not that style, so it must cost more. The exact ratio is our choice, no source.
- Blockers give no points: "does not have X" is true of nearly every page and would lift every score.
- Measured limits come from the 94 captured pages: top quarter for words and links, more than half for dark area and square buttons.

## Changed after the first run (so the known-site test is weaker evidence)

| Style | Problem seen | Change |
|---|---|---|
| Clean online brand | everlane matched, though the list says photo-led shops lack benefit icons | Benefit icons mandatory, people photos common |
| Expressive | Its common signs were the same as Playful pop's, so poppi scored higher here | Replaced with display type and mixed image sizes |
| Editorial | stetson passed on two story blocks at the bottom of the page | Question now asks about most of the main content |

## Limits

- Home page, desktop only. Both scorers are the same AI model, so agreement is not proof.
- A match says how alike a page is, not how good it looks.
