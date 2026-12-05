import assert from "node:assert/strict";
import { test } from "node:test";
import type { Claim, ClaimKind } from "../shared/claim/claim.ts";
import { checkConsistency } from "./check-consistency.ts";
import { roleVerbStrength } from "../shared/claim/role-verb.ts";

const claim = (kind: ClaimKind, value: string, blockId: string): Claim => ({
  kind,
  value,
  normalized: value,
  blockId,
});

test("tech claims are not checked", () => {
  const result = checkConsistency([claim("tech", "Go", "r1")], [claim("tech", "Rust", "p1")]);
  assert.equal(result.verdict.passed, true);
  assert.equal(result.verdict.gate, "consistency");
});

test("period and company mismatches map to their rules", () => {
  const result = checkConsistency(
    [claim("period", "2023.03", "r1"), claim("company", "A사", "r2")],
    [claim("period", "2022.01", "p1"), claim("company", "B사", "p2")],
  );
  assert.deepEqual(
    result.verdict.violations.map((v) => v.rule),
    ["period-mismatch", "company-mismatch"],
  );
});

test("company aliases are equivalent", () => {
  const result = checkConsistency(
    [claim("company", "네이버", "r1")],
    [claim("company", "NAVER", "p1")],
    [["네이버", "NAVER"]],
  );
  assert.equal(result.verdict.passed, true);
});

test("role-verb rule is skipped when resume has no known verb", () => {
  const result = checkConsistency([], [claim("role-verb", "주도", "p1")]);
  assert.equal(result.verdict.passed, true);
  assert.equal(result.warnings.length, 0);
});

test("equal strength and unknown verbs produce nothing", () => {
  const result = checkConsistency(
    [claim("role-verb", "개발", "r1")],
    [claim("role-verb", "구현", "p1"), claim("role-verb", "없는동사", "p2")],
  );
  assert.equal(result.verdict.passed, true);
  assert.equal(result.warnings.length, 0);
});

test("roleVerbStrength looks up the strength table", () => {
  assert.equal(roleVerbStrength("참여"), 1);
  assert.equal(roleVerbStrength("수행"), 2);
  assert.equal(roleVerbStrength("총괄"), 3);
  assert.equal(roleVerbStrength("toString"), undefined);
});
