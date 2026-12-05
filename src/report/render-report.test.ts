import assert from "node:assert/strict";
import { test } from "node:test";
import { renderReport } from "./render-report.ts";
import type { ReportInput } from "./types.ts";

const base: ReportInput = {
  threshold: 4,
  defaultThreshold: 4,
  total: 4.2,
  passed: true,
  items: [{ id: "impact", score: 4.5, weight: 0.35, evidenceGrade: "primary" }],
  gates: [
    { gate: "fact", passed: true, violations: [] },
    { gate: "consistency", passed: true, violations: [] },
  ],
};

test("기본 합격선이면 (기본값)이 붙는다", () => {
  assert.match(renderReport(base), /^합격선: 4\.0 \(기본값\)/);
});

test("합격선이 바뀌면 변경 안내가 붙는다", () => {
  assert.match(
    renderReport({ ...base, threshold: 3.5 }),
    /합격선: 3\.5 \(기본값 4\.0에서 변경됨\)/,
  );
});

test("가중치는 정수 퍼센트로 표시된다", () => {
  assert.match(renderReport(base), /\| impact \| 4\.5 \| 35% \| primary \|/);
});

test("위반 게이트는 건수와 함께 불합격으로 표시된다", () => {
  const claim = { text: "x" } as never;
  const out = renderReport({
    ...base,
    gates: [
      {
        gate: "fact",
        passed: false,
        violations: [{ rule: "number-mismatch", claim }],
      },
    ],
  });
  assert.match(out, /fact 게이트: 불합격 \(위반 1건\)/);
  assert.match(out, /최종 판정: 불합격/);
});

test("제외 항목은 표 바로 다음 줄에 원래 가중치와 함께 표시된다", () => {
  const lines = renderReport({
    ...base,
    excluded: [
      { id: "job-fit", originalWeight: 0.15 },
      { id: "cls", originalWeight: 0.1 },
    ],
  }).split("\n");
  const row = lines.indexOf("| impact | 4.5 | 35% | primary |");
  assert.equal(
    lines[row + 1],
    "제외 항목: job-fit(원래 가중치 15%), cls(원래 가중치 10%) — 남은 항목의 가중치를 비례해 다시 나눔",
  );
});

test("빈 제외 목록은 출력을 바꾸지 않는다", () => {
  assert.equal(renderReport({ ...base, excluded: [] }), renderReport(base));
});

test("마지막 줄은 고정 안내문이다", () => {
  const lines = renderReport(base).split("\n");
  assert.equal(
    lines.at(-1),
    "참고: 점수는 설정된 기준에 대한 일관성을 나타내며, 이력서의 실제 품질을 보증하지 않습니다.",
  );
});
