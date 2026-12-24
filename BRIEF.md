# building-page-onbrand: starting brief

Status: draft, 2026-12-24. No code yet. The owner's main prompt goes in section 1 and wins over everything below it.

## 1. Owner's main prompt

_(empty: the owner writes this)_

## 2. Goal

A clickable web app that builds page prototypes for a customer. The customer gives their website and says what page
they want. The app produces a page that looks like it belongs on that website, and saves it.

Success = placed next to the customer's real site, the new page looks made by the same team.

Independent project: no code, data, stores or conventions from any other product.

## 3. Main flow

1. **Input**: website URL, type of page, criteria (purpose, audience, content that must appear, mood, things to avoid).
2. **Read the site**: capture what makes it look like itself (section 4). Show it to the user, who can correct it.
3. **Build**: generate a prototype from the brand reading plus the criteria.
4. **Compare**: customer's real page and prototype side by side, desktop and mobile, with a list of what differs.
5. **Refine**: the user asks for changes; each change is a new version, older versions stay.
6. **Save**: the result goes into a library and can be reopened later.

"Harness" also means the way of building can be swapped: run the same input through different build approaches and
compare the results, to learn which one matches best.

## 4. What "on-brand" covers

- Layout: page width, section order and rhythm, spacing, alignment, density
- Type: the fonts really rendered, sizes, weights, letter case
- Color: UI colors kept separate from colors that only come from photos; how much each one is used
- Components: buttons, cards, inputs, navigation; their corners, borders, hover states
- Images: ratio, crop, style, how text sits on them
- Voice: how headlines and buttons are worded

Copying only colors and fonts onto a generic layout counts as a failure.

## 5. What a saved product contains

- the input (URL and criteria) and the build approach used
- the brand reading, with its date and screenshots of the source site
- every prototype version, openable on its own
- the comparison and the owner's verdict

## 6. Scope

In: page prototypes that open in a browser with realistic content.
Out for now: publishing to the customer's site, a real backend for the generated pages, CMS or shop integration.

## 7. Known traps when reading a site

- Popups and cookie bars cover the page. Hide them before taking screenshots.
- A color read during a hover or load transition is wrong. Wait until it stops changing.
- A sold-out product's button does not show the normal button style.
- The font named in CSS may not be the font rendered.
- Hero colors may belong to a seasonal campaign, not to the brand.
- A guessed domain can be another company. Check the page title.
- Scores can pass while the page looks wrong. Always compare the images too.

## 8. Open decisions (owner)

1. Who uses it: only the owner, or customers directly? Decides login, hosting and cost control.
2. What generates the pages: Claude API inside the app, or Claude Code running locally?
3. Prototype format: one self-contained HTML file, or a React project?
4. How a match is judged: owner's eye, a score, or both?
5. First customer sites and page type to test with.
