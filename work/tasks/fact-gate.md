# Task: claim normalization and fact gate (scenario 04)
ALLOW: src/shared/claim/ src/fact-gate/ tests/scenarios/04-fact-gate.test.ts
SCENARIOS: 04-fact-gate

Implement:
1. `src/shared/claim/normalize.ts` and `equivalence.ts` (shared because `consistency` will reuse them). Claim type already exists in `src/shared/claim/claim.ts`; do not change it.
   - `normalizeValue(kind, value)` returns a canonical string:
     - number: Korean units and separators: `3천만` = `30,000,000` = `30000000` -> "30000000"; `2.5배` -> "2.5x"; `15%` -> "15%"; `120ms` -> "120ms"; `1.2억` -> "120000000"; `5만` -> "50000". Unit suffixes like %, x, ms, 명, 건 stay as suffix.
     - period: `2023.03`, `2023-03`, `2023년 3월`, `2023/3` all -> "2023-03"; year-only stays "2023".
     - company: trim, collapse spaces, strip `(주)`/`㈜`/`주식회사`, lowercase latin.
     - role-verb, tech: trim and lowercase latin.
   - `claimsEquivalent(a, b, aliases?)`: same kind and equal normalized values; for company, also equal when both appear in the same alias group (`aliases: string[][]`).
2. `src/fact-gate/check-facts.ts`: `checkFacts(claims: Claim[], canonical: Claim[], aliases?): Verdict` (Verdict from `src/shared/verdict/verdict.ts`, gate "fact"). Only kinds number, period, company are checked. A claim with no equivalent in `canonical` yields a Violation with rule "claim-unsupported". `passed` is true iff violations is empty.

## Tests
Make real, keep every title EXACTLY, no deletions/renames: tests/scenarios/04-fact-gate.test.ts. The test "심은 오류 골든 케이스 전부를 차단한다" should loop over at least 6 seeded fabricated claims (different numbers, periods, companies) and assert each yields a violation.
Add unit tests next to the code: src/shared/claim/*.test.ts and src/fact-gate/*.test.ts with a table of normalization examples (use the examples above).
