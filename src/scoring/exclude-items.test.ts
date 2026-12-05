import assert from "node:assert/strict";
import { test } from "node:test";
import { excludeItems } from "./exclude-items.ts";
import type { ScoringConfig } from "./types.ts";

const anchors = { excellent: 10, pass: 8, poor: 4 };

const config: ScoringConfig = {
  threshold: 4,
  gates: { fact: { enabled: true }, consistency: { enabled: true } },
  items: {
    a: { weight: 0.5, anchors, evidenceGrade: "primary" },
    b: { weight: 0.3, anchors, evidenceGrade: "study" },
    c: { weight: 0.2, anchors, evidenceGrade: "design-proposal" },
  },
};

test("excludeItems는 남은 가중치를 합 1로 다시 나눈다", () => {
  const result = excludeItems(config, ["a"]);
  assert.deepEqual(Object.keys(result.config.items), ["b", "c"]);
  assert.ok(Math.abs((result.config.items.b?.weight ?? 0) - 0.6) < 1e-9);
  assert.ok(Math.abs((result.config.items.c?.weight ?? 0) - 0.4) < 1e-9);
  assert.deepEqual(result.excluded, [{ id: "a", originalWeight: 0.5 }]);
  assert.deepEqual(result.config.gates, config.gates);
  assert.equal(result.config.threshold, 4);
  assert.equal(config.items.a?.weight, 0.5);
});

test("excludeItems는 빈 목록이면 설정을 바꾸지 않는다", () => {
  const result = excludeItems(config, []);
  assert.deepEqual(result.config, config);
  assert.deepEqual(result.excluded, []);
});

test("excludeItems는 모르는 이름, 중복 이름, 전부 제외를 거절한다", () => {
  assert.throws(() => excludeItems(config, ["zzz"]), /zzz/);
  assert.throws(() => excludeItems(config, ["a", "a"]), /"a"/);
  assert.throws(() => excludeItems(config, ["a", "b", "c"]), /every item/);
  assert.throws(() => excludeItems(config, ["fact"]), /fact/);
});
