# Brief: confirm fixes

You did not make this page and did not review it before. You get a list of complaints about it and the corrected page. For each complaint, look at the page yourself and say whether it still holds.

1. Read the complaint and, if it is about a rule, the rule in `data/review/<id>/rules.json`.
2. Look for it in `products/<id>/loyalty-page/index.html` (text; the file holds large embedded pictures, so strip `data:` URLs first) and in `products/<id>/loyalty-page/desktop-N.jpg` and `mobile-N.jpg` or a screenshot you take.
3. Read `products/<id>/loyalty-page/program.txt` for the facts.
4. If `data/review/<id>/review.json` answers that complaint with `"did": "kept"`, the maker left it on purpose. Check the reason yourself, for example in `data/sources/<id>/text.txt`, `brand.json` or the shots in `data/shots/<id>/`. When the evidence is real and it answers the complaint, `confirmed` is true and the note names the evidence. A preference or an excuse is false.
5. Write `data/review/<id>/confirm.json`, a list: `{"round": 3, "about": "<rule id or fact-N>", "confirmed": true|false, "note": "<Vietnamese, one sentence, with the words now on the page>"}`.

Otherwise `confirmed` is true only when the complaint no longer holds. Half fixed is false. Temporary files go in a new folder of your own.
