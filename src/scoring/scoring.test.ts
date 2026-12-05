import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, countQuantified, scoreItem, validateConfig } from "./index.ts";
import type { Anchors, ScoringConfig } from "./index.ts";

const LOWER: Anchors = { excellent: 1, pass: 2, poor: 4 };
const HIGHER: Anchors = { excellent: 10, pass: 8, poor: 4 };

const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} !== ${expected}`);

const scoreCases: [string, number, Anchors, number][] = [
  ["lower excellent", 1, LOWER, 5],
  ["lower better than excellent", 0, LOWER, 5],
  ["lower between excellent and pass", 1.5, LOWER, 4.5],
  ["lower pass", 2, LOWER, 4],
  ["lower between pass and poor", 3, LOWER, 3],
  ["lower poor", 4, LOWER, 2],
  ["lower worse than poor", 5, LOWER, 1],
  ["lower clamped at 0", 6, LOWER, 0],
  ["lower far worse", 100, LOWER, 0],
  ["higher excellent", 10, HIGHER, 5],
  ["higher better than excellent", 12, HIGHER, 5],
  ["higher between excellent and pass", 9, HIGHER, 4.5],
  ["higher pass", 8, HIGHER, 4],
  ["higher between pass and poor", 6, HIGHER, 3],
  ["higher poor", 4, HIGHER, 2],
  ["higher worse than poor", 2, HIGHER, 1],
  ["higher clamped at 0", 0, HIGHER, 0],
  ["higher negative", -5, HIGHER, 0],
];

for (const [name, value, anchors, expected] of scoreCases) {
  test(`scoreItem: ${name}`, () => near(scoreItem(value, anchors), expected));
}

test("scoreItem rejects invalid anchors", () => {
  assert.throws(() => scoreItem(1, { excellent: 1, pass: 3, poor: 2 }));
  assert.throws(() => scoreItem(1, { excellent: 2, pass: 2, poor: 3 }));
});

const config = (overrides: Partial<ScoringConfig> = {}): ScoringConfig => ({
  threshold: 4.0,
  gates: { fact: { enabled: true }, consistency: { enabled: true } },
  items: {
    a: { weight: 0.25, anchors: LOWER, evidenceGrade: "primary" },
    b: { weight: 0.75, anchors: HIGHER, evidenceGrade: "study" },
  },
  ...overrides,
});

const aggregateCases: [string, Record<string, number>, number, number, boolean, boolean][] = [
  ["weighted total at threshold", { a: 4, b: 4 }, 4.0, 4, true, false],
  ["weights applied", { a: 5, b: 3 }, 4.0, 3.5, false, false],
  ["custom threshold flagged", { a: 5, b: 5 }, 4.5, 5, true, true],
  ["below custom threshold", { a: 4, b: 4 }, 4.5, 4, false, true],
];

for (const [name, scores, threshold, total, passed, thresholdChanged] of aggregateCases) {
  test(`aggregate: ${name}`, () => {
    const result = aggregate(scores, config({ threshold }));
    near(result.total, total);
    assert.equal(result.passed, passed);
    assert.equal(result.thresholdChanged, thresholdChanged);
  });
}

const invalidCases: [string, ScoringConfig][] = [
  ["fact gate disabled", config({ gates: { fact: { enabled: false }, consistency: { enabled: true } } })],
  ["consistency gate disabled", config({ gates: { fact: { enabled: true }, consistency: { enabled: false } } })],
  ["threshold negative", config({ threshold: -0.1 })],
  ["threshold above 5", config({ threshold: 5.1 })],
  ["zero weight", config({ items: { a: { weight: 0, anchors: LOWER, evidenceGrade: "primary" }, b: { weight: 1, anchors: HIGHER, evidenceGrade: "study" } } })],
  ["negative weight", config({ items: { a: { weight: -0.5, anchors: LOWER, evidenceGrade: "primary" }, b: { weight: 1.5, anchors: HIGHER, evidenceGrade: "study" } } })],
  ["weights not summing to 1", config({ items: { a: { weight: 0.3, anchors: LOWER, evidenceGrade: "primary" }, b: { weight: 0.3, anchors: HIGHER, evidenceGrade: "study" } } })],
  ["non-monotone anchors", config({ items: { a: { weight: 1, anchors: { excellent: 1, pass: 3, poor: 2 }, evidenceGrade: "primary" } } })],
];

for (const [name, invalid] of invalidCases) {
  test(`validateConfig rejects: ${name}`, () => assert.throws(() => validateConfig(invalid), Error));
}

test("validateConfig accepts a valid config", () => validateConfig(config()));

test("countQuantified counts only number claims", () => {
  const claim = (kind: "number" | "tech", value: string) => ({ kind, value, normalized: value, blockId: "b" });
  assert.equal(countQuantified([claim("number", "3"), claim("tech", "ts"), claim("number", "5")]), 2);
  assert.equal(countQuantified([]), 0);
});
