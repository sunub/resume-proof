import assert from "node:assert/strict";
import { test } from "node:test";
import { checkConsistency } from "../../src/consistency/index.ts";
import type { Claim, ClaimKind } from "../../src/shared/claim/claim.ts";

const claim = (kind: ClaimKind, value: string, blockId: string): Claim => ({
  kind,
  value,
  normalized: value,
  blockId,
});

test("이력서와 포트폴리오의 수치가 다르면 number-mismatch로 불합격한다", () => {
  const portfolioClaim = claim("number", "75%", "p1");
  const result = checkConsistency([claim("number", "15%", "r1")], [portfolioClaim]);
  assert.equal(result.verdict.passed, false);
  assert.deepEqual(result.verdict.violations, [{ rule: "number-mismatch", claim: portfolioClaim }]);
});

test("3천만과 30,000,000처럼 단위만 다른 수치는 같은 claim으로 본다", () => {
  const result = checkConsistency(
    [claim("number", "3천만", "r1")],
    [claim("number", "30,000,000", "p1")],
  );
  assert.equal(result.verdict.passed, true);
});

test("포트폴리오의 역할 동사가 이력서보다 강하면 role-verb-stronger로 불합격한다", () => {
  const result = checkConsistency([claim("role-verb", "참여", "r1")], [claim("role-verb", "주도", "p1")]);
  assert.equal(result.verdict.passed, false);
  assert.equal(result.verdict.violations[0]?.rule, "role-verb-stronger");
});

test("포트폴리오의 역할 동사가 이력서보다 약하면 경고만 낸다", () => {
  const result = checkConsistency([claim("role-verb", "주도", "r1")], [claim("role-verb", "참여", "p1")]);
  assert.equal(result.verdict.passed, true);
  assert.equal(result.warnings.length, 1);
  assert.equal(result.warnings[0]?.rule, "role-verb-weaker");
});
