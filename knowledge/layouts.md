# Layouts for a loyalty page

Try them: `node products/layouts/library/build.mjs`, then http://localhost:4100/product/layouts/library (needs the private `products/` folder).
The list, with when to use each one, is `tools/loyalty/layouts/list.mjs`: 10 blocks, 37 layouts, 4 whole pages.

## How it stays simple

1. A block has one markup and one set of data. `data-layout` is the only thing that changes, so a layout can be a setting in Joy.
2. Any number of items works, and a reward without a picture shows its value in the brand's type.
3. No layout needs data that Joy's block does not have.
4. The brand comes from about 25 values (type, colours, button, picture shape) and its own photos, never from a layout made for one store.
5. No box, border or shadow around items by default. Space and thin lines do the grouping. Add a box only when the brand's own site uses boxes.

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
