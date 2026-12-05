import assert from "node:assert/strict";
import { test } from "node:test";
import type { Block } from "../shared/document/block.ts";
import { problemSolvingEvidence } from "./problem-solving.ts";

const block = (id: string, text: string): Block => ({ id, page: 1, text, source: "text-layer", quote: text });

test("문제 표지, 수치, 동사가 모두 있으면 증거다", () => {
  const report = problemSolvingEvidence([
    block("a", "배치 병목 원인을 분석해 처리 시간을 6시간에서 55분으로 단축했습니다."),
  ]);
  assert.deepEqual(report, { evidenceBlockIds: ["a"], count: 1 });
});

test("문제 표지, 수치, 동사 중 하나라도 없으면 증거가 아니다", () => {
  const report = problemSolvingEvidence([
    block("a", "장애를 분석해 재발을 막았습니다."),
    block("b", "장애 14건이 발생했습니다."),
    block("c", "처리 시간을 6시간에서 55분으로 단축했습니다."),
  ]);
  assert.equal(report.count, 0);
});
