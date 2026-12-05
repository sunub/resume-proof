import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, countQuantified, DEFAULT_CONFIG, scoreItem } from "../../src/scoring/index.ts";
import type { Claim } from "../../src/shared/claim/claim.ts";

const anchors = { excellent: 1, pass: 2, poor: 4 };

test("우수 앵커는 5점, 합격 앵커는 4점, 불합격 앵커는 2점으로 환산된다", () => {
  assert.equal(scoreItem(anchors.excellent, anchors), 5);
  assert.equal(scoreItem(anchors.pass, anchors), 4);
  assert.equal(scoreItem(anchors.poor, anchors), 2);
});

test("앵커 사이는 직선으로 환산되어 경계에서 점프하지 않는다", () => {
  const eps = 1e-9;
  for (const boundary of [anchors.excellent, anchors.pass, anchors.poor]) {
    const gap = Math.abs(scoreItem(boundary - eps, anchors) - scoreItem(boundary + eps, anchors));
    assert.ok(gap < 1e-6, `jump at ${boundary}: ${gap}`);
  }
  assert.ok(Math.abs(scoreItem(1.5, anchors) - 4.5) < 1e-9);
  assert.ok(Math.abs(scoreItem(3, anchors) - 3) < 1e-9);
});

test("총점이 합격선 미만이면 불합격이다", () => {
  const result = aggregate({ "lcp-seconds": 3.9, "quantified-metrics": 4.0 }, DEFAULT_CONFIG);
  assert.ok(result.total < DEFAULT_CONFIG.threshold);
  assert.equal(result.passed, false);
  assert.equal(aggregate({ "lcp-seconds": 4, "quantified-metrics": 4 }, DEFAULT_CONFIG).passed, true);
});

test("근거가 있는 항목은 외부 합격 경계가 기본 설정에서 4.0점이다", () => {
  const lcp = DEFAULT_CONFIG.items["lcp-seconds"];
  assert.ok(lcp);
  assert.equal(lcp.evidenceGrade, "primary");
  assert.equal(scoreItem(2.5, lcp.anchors), 4.0);
  assert.ok(scoreItem(4.1, lcp.anchors) < 2.0);
});

test("정량 지표를 지운 이력서는 원본보다 점수가 낮다", () => {
  const item = DEFAULT_CONFIG.items["quantified-metrics"];
  assert.ok(item);
  const claim = (kind: Claim["kind"], value: string): Claim => ({ kind, value, normalized: value, blockId: "b1" });
  const original: Claim[] = [
    claim("number", "30%"),
    claim("number", "5배"),
    claim("number", "1200건"),
    claim("number", "4명"),
    claim("number", "99.9%"),
    claim("number", "2주"),
    claim("tech", "TypeScript"),
  ];
  const stripped = original.filter((c) => c.kind !== "number");
  assert.ok(scoreItem(countQuantified(stripped), item.anchors) < scoreItem(countQuantified(original), item.anchors));
});
