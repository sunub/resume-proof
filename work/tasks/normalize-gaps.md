# Task: number and period normalization gaps
ALLOW: src/shared/claim/
SCENARIOS:

Extend `src/shared/claim/normalize.ts` (and its test file `normalize.test.ts` in the same folder). Do NOT change the `Claim` type or `claimsEquivalent`. Do not add dependencies. Existing tests must keep passing and existing titles must not be removed or changed.

Fix these two known gaps in `normalizeValue`:
1. Mixed Korean unit numbers: `"3천5백만"` must normalize to the same string as `"35,000,000"` and as `"3500만"`. Support combinations of the unit characters 천(1e3) 백(1e2) inside a 만/억/조 group (for example `"3천5백만"`, `"1억2천만"`, `"2억5천만"`), where each group is a number optionally followed by 천 or 백 digits, as is conventional. Keep supporting what already works (`"3,500만"`, `"38%"`, `"1.2초"`, `"2배"`, etc.); read the current implementation and the existing tests first.
2. Full dates: a period such as `"2023.03.15"` or `"2023-03-15"` or `"2023년 3월 15일"` must normalize to the same value as the month-level period already used (`"2023.03"`), so a date and its month are equivalent. Read the existing `normalizePeriod` behavior and tests first and extend it minimally. Day information is dropped on purpose.
Add test cases for every new accepted form AND at least three negative cases that must stay unequal (for example `"3천5백만"` versus `"3천만"`, `"2023.03.15"` versus `"2023.04"`, and a non-numeric string that must keep its current behavior).
