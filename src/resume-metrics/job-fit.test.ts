import assert from "node:assert/strict";
import { test } from "node:test";
import type { Block } from "../shared/document/block.ts";
import { jobFit } from "./job-fit.ts";

const block = (id: string, text: string): Block => ({ id, page: 1, text, source: "text-layer", quote: text });
const blocks = [block("b1", "Type Script 와 React 로 개발"), block("b2", "AWS 인프라 운영")];

test("키워드가 있으면 충족, 없으면 미충족", () => {
  const report = jobFit(blocks, [
    { id: "r1", keywords: ["aws"], required: true },
    { id: "r2", keywords: ["Kubernetes", "k8s"], required: true },
  ]);
  assert.equal(report.items[0]?.covered, true);
  assert.deepEqual(report.items[0]?.evidenceBlockIds, ["b2"]);
  assert.deepEqual(report.items[0]?.matchedKeywords, ["aws"]);
  assert.equal(report.items[1]?.covered, false);
  assert.deepEqual(report.uncoveredRequiredIds, ["r2"]);
});

test("대소문자와 공백을 무시한다", () => {
  const report = jobFit(blocks, [{ id: "r1", keywords: ["TypeScript"], required: false }]);
  assert.equal(report.items[0]?.covered, true);
});

test("필수와 선택 커버리지를 따로 계산한다", () => {
  const report = jobFit(blocks, [
    { id: "r1", keywords: ["react"], required: true },
    { id: "r2", keywords: ["go"], required: false },
    { id: "r3", keywords: ["aws"], required: false },
    { id: "r4", keywords: ["rust"], required: false },
  ]);
  assert.equal(report.requiredCoverage, 1);
  assert.equal(report.overallCoverage, 0.5);
});

test("필수 요건이 없으면 requiredCoverage는 1이다", () => {
  const report = jobFit(blocks, [{ id: "r1", keywords: ["rust"], required: false }]);
  assert.equal(report.requiredCoverage, 1);
});

test("빈 키워드 목록과 중복 id는 에러다", () => {
  assert.throws(() => jobFit(blocks, [{ id: "r1", keywords: [], required: true }]));
  assert.throws(() =>
    jobFit(blocks, [
      { id: "r1", keywords: ["a"], required: true },
      { id: "r1", keywords: ["b"], required: false },
    ]),
  );
});
