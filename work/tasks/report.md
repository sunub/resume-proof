# Task: evaluation report (scenario 10)
ALLOW: src/report/ src/shared/evidence/ src/scoring/types.ts src/scoring/index.ts tests/scenarios/10-report.test.ts
SCENARIOS: 10-report

Implement the feature folder `src/report/`. It may import only its own files, `src/shared/`, and external packages. It must NOT import `src/scoring/`.

## Step 1: share the evidence grade type
`EvidenceGrade` is currently declared in `src/scoring/types.ts` (`"primary" | "study" | "design-proposal"`). The report needs it too, and feature folders cannot import each other, so move it:
- create `src/shared/evidence/evidence-grade.ts` exporting `type EvidenceGrade = "primary" | "study" | "design-proposal"`
- make `src/scoring/types.ts` import it from `../shared/evidence/evidence-grade.ts` instead of declaring it, and keep `EvidenceGrade` exported from `src/scoring/index.ts` so existing imports keep working. Make no other change under `src/scoring/`.

## Step 2: report renderer
`renderReport(input: ReportInput): string` in `src/report/render-report.ts`, re-exported from `src/report/index.ts`. Types in `src/report/types.ts`:
- `ReportItem = { id: string; score: number; weight: number; evidenceGrade: EvidenceGrade }`
- `ReportInput = { threshold: number; defaultThreshold: number; total: number; passed: boolean; items: ReportItem[]; gates: Verdict[] }` (`Verdict` from `src/shared/verdict/verdict.ts`)

Output is Markdown text with these parts, in this order:
1. A line `합격선: <threshold with one decimal>`. If `threshold !== defaultThreshold` append ` (기본값 <defaultThreshold with one decimal>에서 변경됨)`, otherwise append ` (기본값)`.
2. A table with header `| 항목 | 점수 | 가중치 | 근거 등급 |`, one row per item. Score has exactly one decimal (`toFixed(1)`). Weight is shown as an integer percent (`Math.round(weight * 100)` followed by `%`). Evidence grade label: `primary` for primary, `study` for study, `설계 제안` for design-proposal.
3. A line `총점: <total with one decimal>`.
4. One line per gate: `<fact or consistency> 게이트: 통과` or `<name> 게이트: 불합격 (위반 <count>건)`.
5. A line `최종 판정: 합격` only when `passed` is true and every gate has `passed` true; otherwise `최종 판정: 불합격`.
6. The fixed last line: `참고: 점수는 설정된 기준에 대한 일관성을 나타내며, 이력서의 실제 품질을 보증하지 않습니다.`
Every displayed number that is a score or total uses one decimal; no number in the output may have two or more decimals.

## Tests
Make real, keep every title EXACTLY, do not delete or rename titles: tests/scenarios/10-report.test.ts. Cover: threshold 4.0 equal to default shows `(기본값)`; threshold 3.5 shows the changed notice with default 4.0; all three grade labels appear; a score of 4.04 renders as `4.0` and a total of 3.96 renders as `4.0`; a failing gate makes the final verdict 불합격 even when `passed` is true.
Add unit tests next to the code in src/report/*.test.ts.
