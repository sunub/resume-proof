import assert from "node:assert/strict";
import { test } from "node:test";
import { renderReport } from "../../src/report/index.ts";
import type { ReportInput } from "../../src/report/index.ts";

const base: ReportInput = {
  threshold: 4,
  defaultThreshold: 4,
  total: 4.2,
  passed: true,
  items: [
    { id: "a", score: 4.5, weight: 0.5, evidenceGrade: "primary" },
    { id: "b", score: 4.0, weight: 0.3, evidenceGrade: "study" },
    { id: "c", score: 3.5, weight: 0.2, evidenceGrade: "design-proposal" },
  ],
  gates: [
    { gate: "fact", passed: true, violations: [] },
    { gate: "consistency", passed: true, violations: [] },
  ],
};

test("리포트에 적용된 합격선과 기본값 대비 변경 여부가 표시된다", () => {
  assert.match(renderReport(base), /합격선: 4\.0 \(기본값\)/);
  assert.match(
    renderReport({ ...base, threshold: 3.5 }),
    /합격선: 3\.5 \(기본값 4\.0에서 변경됨\)/,
  );
});

test("항목마다 근거 등급(primary, study, 설계 제안)이 표시된다", () => {
  const out = renderReport(base);
  assert.match(out, /\| a \| 4\.5 \| 50% \| primary \|/);
  assert.match(out, /\| b \| 4\.0 \| 30% \| study \|/);
  assert.match(out, /\| c \| 3\.5 \| 20% \| 설계 제안 \|/);
});

test("점수는 소수점 한 자리로 표시된다", () => {
  const out = renderReport({
    ...base,
    total: 3.96,
    items: [{ id: "a", score: 4.04, weight: 1, evidenceGrade: "primary" }],
  });
  assert.match(out, /\| a \| 4\.0 \|/);
  assert.match(out, /총점: 4\.0/);
  assert.doesNotMatch(out, /\d\.\d{2,}/);
});

test("실패한 게이트가 있으면 passed가 true여도 최종 판정은 불합격이다", () => {
  const out = renderReport({
    ...base,
    gates: [{ gate: "consistency", passed: false, violations: [] }],
  });
  assert.match(out, /최종 판정: 불합격/);
  assert.doesNotMatch(out, /최종 판정: 합격/);
});
