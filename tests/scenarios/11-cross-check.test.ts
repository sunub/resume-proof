import assert from "node:assert/strict";
import { test } from "node:test";
import { crossCheck } from "../../src/cross-check/index.ts";
import type { Project } from "../../src/cross-check/index.ts";

const resume: Project[] = [
  {
    name: "검색 서버",
    period: "2025.12 - 2026.06",
    figures: [
      { label: "정답 1위 비율", values: [53, 71], unit: "%", source: "r1" },
      { label: "색인 시간", values: [170, 99], unit: "초", percent: 42, source: "r2" },
      { label: "판정 불일치", values: [0], unit: "건", owner: "self", source: "r3" },
    ],
  },
  {
    name: "디자인 시스템",
    figures: [{ label: "규격 충족률", values: [77.5, 93], unit: "%", source: "r4" }],
  },
  { name: "리뷰 분석", team: 5, figures: [{ label: "오답 감소", values: [69, 21], unit: "건", percent: -69.6, source: "r5" }] },
];

const portfolio: Project[] = [
  {
    name: "검색 서버",
    period: "2025.12 - 2026.04",
    figures: [
      { label: "정답 1위 비율", values: [53, 71], unit: "%", source: "p16" },
      { label: "색인 시간", values: [170, 99], unit: "초", percent: 42, source: "p15" },
      { label: "판정 불일치", values: [0], unit: "건", owner: "shared", source: "p5" },
      { label: "메모리", values: [870, 125], unit: "MB", percent: -85.6, source: "p14" },
    ],
  },
  {
    name: "디자인 시스템",
    figures: [{ label: "읽는 토큰", values: [137, 6.9], unit: "K", percent: -95, source: "p10" }],
  },
  { name: "리뷰 분석", team: 5, figures: [{ label: "오답 감소", values: [69, 21], unit: "건", percent: -69.6, source: "p19" }] },
];

test("이력서 주장 중 뒷받침된 것, 근거 없는 것, 협업 범위 경고, 상세화를 한 번에 분류한다", () => {
  const result = crossCheck(resume, portfolio);
  assert.equal(result.passed, false);
  assert.deepEqual(
    result.contradictions.map((item) => [item.project, item.field]),
    [["검색 서버", "period"]],
  );
  assert.deepEqual(
    result.unsupported.map((item) => item.figure.label),
    ["규격 충족률"],
  );
  assert.deepEqual(
    result.scopeWarnings.map((item) => item.project),
    ["검색 서버"],
  );
  assert.deepEqual(
    result.elaborated.map((item) => item.figure.label).sort(),
    ["메모리", "읽는 토큰"],
  );
  assert.deepEqual(result.coverage, { supported: 4, total: 5, ratio: 0.8 });
  assert.deepEqual(result.derivedMismatches, []);
});
