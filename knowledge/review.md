# Review: who says a built page is on brand

The maker never judges its own page. `check-page.mjs` only finds technical faults (overflow, contrast, tap size); passing it says nothing about the brand.

## Roles
| Role | Sees | Must not see | Gives |
|---|---|---|---|
| Brand reader | The real site only | The built page, the maker's direction | `rules.json`: what the brand does and never does, each with a place or a number |
| Maker | The real site, the rules | The answer keys | The page |
| Rule checker | Rules, both sets of screenshots, measured numbers | The maker's reasons | `check.json`: every rule pass, partial or fail |
| Two style scorers | Screenshots of the built page | The target style, each other | The same 47 answers a store gets, so the page gets the same score a store gets |
| Fault finder | Mixed unnamed crops, then the page text and the program | Which crop is real | `faults.json`: which crops are fake and why, and every wrong number or invented fact |

Each role is a separate agent. The brief of each is in `knowledge/review/`. Hand an agent its brief and folder, nothing else: no praise, no reasons, no word on whether faults were planted.

## Verdict
A page passes when all are true:
1. No rule fails. A partial is listed for the owner.
2. No wrong number, invented fact or missing condition stays open.
3. The built page scores highest in the same style as the real site.

The blind result is reported, not a pass mark: words about points give a loyalty page away, so only reasons about looks count, and each becomes a fix or an answer.

## Rounds
1. `node tools/check-page.mjs <id>` is clean, then `node tools/review.mjs <id> <round>`.
2. The four reviewing agents work at the same time.
3. The maker fixes or answers with evidence in `data/review/<id>/review.json`. An answer without a picture or number does not count.
4. A new round gets fresh material. After round 3 a page that still fails is shown as "not passed" with both sides, until the disagreement is settled (below).
5. Points fixed after the last round go to a fresh agent (brief: `knowledge/review/confirm.md`) that writes `data/review/<id>/confirm.json`. A failed rule is cleared only this way or by a recorded decision; a point the maker kept on purpose also needs this agent to check the reason.

## Settling a disagreement
Since 2026-12-24 the owner lets the maker decide what is still argued after the last round and the confirm step. The owner can overrule any decision.
1. First try to fix the page. A decision is for a real disagreement, not for work left undone.
2. A wrong number, an invented fact or a missing condition is never decided away. It is fixed.
3. Look at the real site and the page side by side again. When the evidence does not clearly support the page, the reviewers win and the page is changed.
4. Write `data/review/<id>/decision.json`: `{"round", "by": "maker|owner", "date", "about", "reviewers", "maker", "why"}`. All three views are required, and `why` names a picture or a number.
5. The report shows "Duyệt sau tranh cãi" and who decided. It never shows such a page as passed by the reviewers.

## Testing the reviewers
A reviewer that finds nothing may be blind. Plant known faults in a copy, give it as an ordinary page, and count what each role finds. Do it for a new role, and after any change to a brief. The list of planted faults stays in `keys/`, which no brief mentions.
