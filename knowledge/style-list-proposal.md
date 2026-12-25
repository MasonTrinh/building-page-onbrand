# Style list proposal, round 2, corrected

**Superseded 2026-12-24:** the owner asked for more, finer styles. The current list is the 18 styles in `style-list.json`,
scored as described in `scoring.md`. Knowledge and rules per style: `styles/<id>.json`. Researched and dropped: retro, retail, technical, neo, softdark, softlight
(their files stay as the reason). This file stays as the evidence behind the first 8.

Status: 2026-12-24, reviewed by the critic twice with no must-fix objection left once the round 2 corrections below were made, not approved by the owner. Evidence: home pages in `data/shots/<id>/`
(screenshots and `measure.json`, viewed 2026-12-24). Sources and the four sieve questions: `style-sources.md`.
Settled arguments: `disputes.md`.

Limits: home pages only, desktop only, many wearing a holiday campaign. The maker chose the groups, so shared traits inside a
group are partly expected. Signs below are for recognising a style by eye. They are not scoring criteria yet.

## Keep (8)

| # | Style | Clear examples | Partial examples | Signs to look for | Nearest neighbour and the visible difference |
|---|---|---|---|---|---|
| 1 | Minimal, including luxury | frama, norseprojects | therow, apc (thin captures) | Few elements per screen, large empty areas, small plain type, square corners. Interface black, white or neutral; color comes from photos | Photo-led shop: many repeated product rows and banners. Editorial: headlines with captions and rules |
| 2 | Editorial | kinfolk, vogue, fantasticman | cereal (archive grid), 032c, apartamento | Clear order of headline, short intro, caption or byline; thin rules between blocks; images of mixed sizes set in columns; a distinctive serif or display face | Minimal: no captions, bylines or rules. All examples are magazines; no store confirmed yet |
| 3 | Raw brutalism | drudge, mschf | | System or monospace type, bare text lists and links, almost no spacing or decoration | Dense utility: that has a search box plus a category tree or item grid on the first screen. Only two examples, so evidence is thin |
| 4 | Neobrutalism | oatly | neobrutalismdev (component library, one screen), gumroad (mostly in its drawings) | Hard offset shadow without blur on the boxes that build the page, in an orderly grid. Black outlines are common but do not decide. Only one clear example, so evidence is thin | Playful pop: may have outlines (feastables, poppi, yellowbird), or hard shadows on buttons only (poppi) |
| 5 | Clean online brand (DTC) | ritual, casper, getphils | nestig, allbirds | Lifestyle hero, product row, benefit icons, reviews, split image and text; one or two brand colors on a light page. Pill buttons are only supporting evidence | Playful pop: saturated blocks cover the page. Photo-led shop: lacks benefit icons and split explanations |
| 6 | Playful pop | olipop, poppi, starface, feastables, tonys, magicspoon | yellowbird | Saturated color blocks as backgrounds. Often: fat characterful headlines, stickers, mascots | Clean online brand: light page, color as accent. Measured saturated share 0.23 to 0.81 here, 0.02 to 0.13 there |
| 7 | Product software | linear, attio, notion, raycast, resend, supabase |  | Large short headline, one or two buttons, product interface or code shown large, thin borders, feature grid; light or dark | Clean online brand: photos of people and goods |
| 8 | Dense utility | mcmaster, rockauto, rakuten, craigslist | | Search near the top plus a category tree or grid of many small items on the first screen; small type | Raw brutalism: no search or category structure on the first screen. Word count does not separate them: 157 to 660 per screen here, 218 on drudge |

## Waiting: not enough evidence

| Candidate | What we have | What is missing |
|---|---|---|
| Crafted and illustrated | fishwife, graza, haistergin, springmulberry, dinnerladies share tinted backgrounds, characterful display type and drawings or ornament | No source read so far names this exact mix; Tilda "hand-drawn" and Siteinspire "illustrative" are close |
| Swiss | larsmueller, partial | klim contradicted it. Needs sites with a visible column grid, flush-left text and strong size contrast |
| Cinematic dark | ossawine, jackdaniels | More commercial sites |
| Heritage | filson | stetson and redwing look like ordinary photo-led shops |
| Expressive, experimental | txtbooks, malaproject | More sites; near what NN/g calls antidesign |
| Product showcase | appleairpods, dji | A source that names it |
| Old-web nostalgia | poolsuite, spacejam | An ordinary commercial site |

## Allowed result: "no distinct style"

nike, gymshark, everlane, away, on, redwing and stetson are photo-led shops: banner, repeated product rows, neutral
interface. That is a common way to arrange a shop, not a recognisable style. The scorer must be able to say this plainly. theordinary is borderline with row 5.

## Merged or dropped

- Luxury into minimal: provisional. Only therow was captured. Other luxury houses refused the tool, and the replacement batch
  was stopped to save the owner's mobile data. Ecwid merges the two as well.
- Soft lifestyle into clean online brand: nestig shares components with ritual, though not the section order or the page color.
- Dark product software into product software: linear and attio share the same structure.
- Corporate: ibm, govuk and accenture share no look.
