import assert from "node:assert/strict";
import { test } from "node:test";
import type { Claim, ClaimKind } from "../shared/claim/claim.ts";
import { checkFacts } from "./check-facts.ts";

const claim = (kind: ClaimKind, value: string): Claim => ({ kind, value, normalized: "", blockId: "b" });

const canonical = [claim("number", "3천만"), claim("period", "2023.03"), claim("company", "(주)네이버")];

test("정본과 동치인 claim은 통과한다", () => {
  const verdict = checkFacts(
    [claim("number", "30,000,000"), claim("period", "2023년 3월"), claim("company", "네이버")],
    canonical,
  );
  assert.equal(verdict.gate, "fact");
  assert.equal(verdict.passed, true);
  assert.deepEqual(verdict.violations, []);
});

test("정본에 없는 claim은 claim-unsupported다", () => {
  const verdict = checkFacts([claim("number", "5만")], canonical);
  assert.equal(verdict.passed, false);
  assert.equal(verdict.violations[0]?.rule, "claim-unsupported");
});

test("role-verb와 tech는 검사하지 않는다", () => {
  assert.equal(checkFacts([claim("tech", "Rust"), claim("role-verb", "led")], canonical).passed, true);
});

test("별칭 그룹의 회사명은 통과한다", () => {
  assert.equal(checkFacts([claim("company", "NAVER")], canonical, [["네이버", "NAVER"]]).passed, true);
});
