# Task: consistency gate (scenario 05)
ALLOW: src/consistency/ tests/scenarios/05-consistency-gate.test.ts
SCENARIOS: 05-consistency-gate

Implement the feature folder `src/consistency/`. It may import only its own files, `src/shared/`, and external packages. Do NOT modify anything under `src/shared/` (the Claim and Verdict contracts are fixed). Reuse `claimsEquivalent` from `src/shared/claim/equivalence.ts` and the `Verdict`/`Violation` types from `src/shared/verdict/verdict.ts`.

## API
`checkConsistency(resume: Claim[], portfolio: Claim[], aliases: string[][] = []): ConsistencyResult` in `src/consistency/check-consistency.ts`, re-exported from `src/consistency/index.ts`.

Types in `src/consistency/types.ts`:
- `ConsistencyWarning = { rule: "role-verb-weaker"; claim: Claim }`
- `ConsistencyResult = { verdict: Verdict; warnings: ConsistencyWarning[] }`

## Rules
The resume is the source of truth. Every claim checked below is a claim from `portfolio`.
1. Kinds number, period, company: a portfolio claim must have an equivalent (via `claimsEquivalent`, passing `aliases`) among the resume claims. If none exists, add a Violation whose `rule` is `number-mismatch`, `period-mismatch`, or `company-mismatch` according to the claim kind, and whose `claim` is the portfolio claim. Units written differently must be treated as equal (`3천만` equals `30,000,000`) because `claimsEquivalent` already normalizes; do not reimplement normalization.
2. Kind role-verb: strength table in `src/consistency/role-verb-strength.ts`:
   - strength 1: 참여, 지원, 보조
   - strength 2: 기여, 구현, 개발, 개선, 수행
   - strength 3: 주도, 설계, 리드, 총괄
   Look verbs up after `normalizeValue("role-verb", value)` from `src/shared/claim/normalize.ts`. Verbs not in the table are ignored. Let `maxResume` be the highest strength among known resume verbs; if the resume has no known verb, skip this rule entirely. For each portfolio role-verb claim with known strength s: s > maxResume gives a Violation with rule `role-verb-stronger`; s < maxResume gives a warning `role-verb-weaker` (no violation); s equal to maxResume gives nothing.
3. Kinds tech are not checked.
4. `verdict.gate` is `"consistency"`; `verdict.passed` is true iff `violations` is empty. Warnings never affect `passed`.

## Tests
Make real, keep every title EXACTLY, do not delete or rename titles: tests/scenarios/05-consistency-gate.test.ts. Build `Claim` objects directly (blockId such as "r1" and "p1"). Cover: 15% vs 75% fails with number-mismatch; 3천만 vs 30,000,000 passes; 주도 in portfolio vs 참여 in resume fails with role-verb-stronger; 참여 in portfolio vs 주도 in resume passes with exactly one warning; company alias groups; period 2023.03 vs 2023-03 passes.
Add unit tests next to the code in src/consistency/*.test.ts.
