import assert from "node:assert/strict";
import { test } from "node:test";
import { ROLE_VERB_STEMS, roleVerbStrength } from "./role-verb.ts";

test("역할 동사 강도를 돌려주고 모르는 동사는 undefined다", () => {
  assert.equal(roleVerbStrength("참여"), 1);
  assert.equal(roleVerbStrength("개발"), 2);
  assert.equal(roleVerbStrength("주도"), 3);
  assert.equal(roleVerbStrength("없는동사"), undefined);
});

test("어간 목록은 12개다", () => {
  assert.equal(ROLE_VERB_STEMS.length, 12);
  assert.ok(ROLE_VERB_STEMS.includes("총괄"));
});
