import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, validateConfig } from "../../src/scoring/index.ts";
import type { ItemConfig, ScoringConfig } from "../../src/scoring/index.ts";

const lcp = DEFAULT_CONFIG.items["lcp-seconds"] as ItemConfig;
const quantified = DEFAULT_CONFIG.items["quantified-metrics"] as ItemConfig;

const withItems = (a: ItemConfig, b: ItemConfig): ScoringConfig => ({
  ...DEFAULT_CONFIG,
  items: { "lcp-seconds": a, "quantified-metrics": b },
});

test("사실 게이트와 정합성 게이트를 끄는 설정은 시작 시 거부된다", () => {
  validateConfig(DEFAULT_CONFIG);
  assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, gates: { fact: { enabled: false }, consistency: { enabled: true } } }), Error);
  assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, gates: { fact: { enabled: true }, consistency: { enabled: false } } }), Error);
});

test("합격선이 0에서 5 사이가 아니면 거부된다", () => {
  for (const threshold of [-0.1, 5.1]) {
    assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, threshold }), Error);
  }
  for (const threshold of [0, 5]) validateConfig({ ...DEFAULT_CONFIG, threshold });
});

test("가중치가 음수이거나 합이 1이 아니면 거부된다", () => {
  assert.throws(() => validateConfig(withItems({ ...lcp, weight: -0.5 }, { ...quantified, weight: 1.5 })), Error);
  assert.throws(() => validateConfig(withItems({ ...lcp, weight: 0.4 }, { ...quantified, weight: 0.4 })), Error);
});

test("앵커 순서가 단조롭지 않으면 거부된다", () => {
  assert.throws(() => validateConfig(withItems({ ...lcp, anchors: { excellent: 1.2, pass: 4.0, poor: 2.5 } }, quantified)), Error);
  assert.throws(() => validateConfig(withItems(lcp, { ...quantified, anchors: { excellent: 5, pass: 5, poor: 2 } })), Error);
});
