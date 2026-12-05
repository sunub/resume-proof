# Task: scoring (scenarios 06, 07)
ALLOW: src/scoring/ tests/scenarios/06-score-conversion.test.ts tests/scenarios/07-config-validation.test.ts
SCENARIOS: 06-score-conversion 07-config-validation

Implement the folder `src/scoring/` (feature folder; may import only its own files, `src/shared/`, external packages).

## Behavior
- Anchors: `{ excellent: number; pass: number; poor: number }`. Direction is inferred: lower-is-better when excellent < pass < poor, higher-is-better when excellent > pass > poor. Any other ordering is invalid.
- `scoreItem(value, anchors)`: piecewise linear. excellent -> 5, pass -> 4, poor -> 2. Better than excellent clamps to 5. Worse than poor continues linearly from 2 down to 0 over the same distance as (poor - pass), clamped at 0. No jumps at boundaries.
- `aggregate(itemScores, config)`: weighted average of item scores (weights from config), `{ total, passed, thresholdChanged }`. `passed` is `total >= config.threshold`. `thresholdChanged` is true when `config.threshold !== DEFAULT_THRESHOLD` (4.0).
- `validateConfig(config)`: throws a descriptive Error for: any gate disabled (`gates.fact.enabled === false` or `gates.consistency.enabled === false`), threshold outside [0, 5], any weight <= 0, weights not summing to 1 (tolerance 1e-9), non-monotone or wrongly ordered anchors.
- `DEFAULT_CONFIG` (in `default-config.ts`): threshold 4.0, both gates enabled, items:
  - `lcp-seconds`: anchors {excellent: 1.2, pass: 2.5, poor: 4.0}, evidenceGrade "primary" (pass and poor are Google Core Web Vitals boundaries; excellent is a design proposal).
  - `quantified-metrics`: count of number claims; anchors {excellent: 8, pass: 5, poor: 2}, evidenceGrade "design-proposal".
  - Weights must sum to 1.
- `countQuantified(claims: Claim[])` returns how many claims have kind "number" (Claim type from `src/shared/claim/claim.ts`).
- Evidence grades type: "primary" | "study" | "design-proposal".

## Tests to make real (replace each `{ todo: true }` with a real test body; keep every test title EXACTLY as is; do not delete or rename titles)
- tests/scenarios/06-score-conversion.test.ts
- tests/scenarios/07-config-validation.test.ts
Additionally add unit tests next to code in src/scoring/*.test.ts (table-driven, values fixed using test-local anchors).
The test "근거가 있는 항목은 외부 합격 경계가 기본 설정에서 4.0점이다" must check that in DEFAULT_CONFIG the `lcp-seconds` item scores exactly 4.0 at 2.5 and below 2.0 for 4.1.
The test "정량 지표를 지운 이력서는 원본보다 점수가 낮다" must build a Claim[] with number claims, remove them, and show the score of `quantified-metrics` is strictly lower.
