# Layouts for a loyalty page

Try them: `node products/layouts/library/build.mjs`, then http://localhost:4100/product/layouts/library (needs the private `products/` folder).
The list, with when to use each one, is `tools/loyalty/layouts/list.mjs`: 10 blocks, 42 layouts, 4 whole pages.

## How it stays simple

1. A block has one markup and one set of data. `data-layout` is the only thing that changes, so a layout can be a setting in Joy.
2. Any number of items works, and a reward without a picture shows its value in the brand's type.
3. No layout needs data that Joy's block does not have.
4. The brand never comes from a layout made for one store. It comes from the brand layer below.
5. No box, border or shadow around items by default. Space and thin lines do the grouping. Add a box only when the brand's own site uses boxes.

## The brand layer

A clean layout alone makes every store look like the same white page. Each store adds, on top of the same layouts:

1. **Look**: about 25 values (type, colours, button, picture shape).
2. **Tones**: the colour of the ground of single blocks (`tones`), taken from the bands on the store's own home page. A block without a tone stays on the page colour.
3. **Drawings**: rewards without a product photo use one thing the brand owns, with the value on it (`marks`): a can poster, a glazed tile, a sachet, a knitted swatch. Levels may have drawings too (`tiers`).
4. **Words**: the brand's own block titles (`titles`).
5. **Skin**: a small CSS file with ornaments only (stripes, bands, shape of the steps). It must not move or hide a block.

Decide how much from the store's site, not from taste: look at its whole home page and count the coloured bands. A store that is almost bare gets one ornament. A loud store gets the loud version.

## The four pages

| Page | Order starts with | Suits |
|---|---|---|
| `rewards` | Hero, account, rewards | Good product pictures, rewards people want |
| `list` | Hero, account, how it works, ways to earn | Quiet brands, few pictures |
| `poster` | Hero, how it works, very large points | Loud type, one strong wide photo |
| `journey` | Hero, levels, account, milestones | Levels or goals are the point of the program |

"Suits" is our judgement from looking at the pages, not a measured result.

## Choosing for a store

1. Look at how the store's own site arranges products and stories, and pick the page nearest to it.
2. Change single blocks where the store's pictures or data ask for it. No photo that survives a wide crop: do not use hero `full`.
3. Two stores shown side by side should not have the same page and the same reward layout.
4. After adding or changing a layout run `node tools/loyalty/layouts/test.mjs`, then look at the pictures. The test does not judge beauty.

## Ways to earn

Ten layouts, all from one repeated card: name, points, unit, done or not, and an optional picture. Settings can produce every one of them, and a click always opens the dialog.

| Layout | Use it when |
|---|---|
| `covers` | The brand has many good photos. A way without a photo shows the brand's colour |
| `stamps` | The brand has a shape of its own: a skull, a plate, a knit diamond. Done fills the stamp |
| `pick` | A quiet list on the left, photo and details of the way under the pointer on the right. On phones it is a plain list |
| `receipt` | Text only, one narrow column |
| `flow` | Strong type and short names. Not for long names |
| `rows`, `cells`, `index`, `side`, `swipe` | Plain lists and numbers |

- White text on a photo needs a shade that starts high enough to sit behind the points, not only behind the name.
- Test with a number like 12500 and a long name: a merchant can type both.
- Points below 16px and units below 13px are too small to read in `flow` on a phone.
