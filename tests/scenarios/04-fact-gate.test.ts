import assert from "node:assert/strict";
import { test } from "node:test";
import { checkFacts } from "../../src/fact-gate/check-facts.ts";
import type { Claim, ClaimKind } from "../../src/shared/claim/claim.ts";

const claim = (kind: ClaimKind, value: string): Claim => ({ kind, value, normalized: "", blockId: "b1" });

const canonical = [
  claim("number", "3천만"),
  claim("number", "15%"),
  claim("period", "2023.03"),
  claim("period", "2021-01"),
  claim("company", "(주)네이버"),
  claim("company", "카카오"),
];

test("정본에 없는 수치를 심은 문서는 사실 게이트에서 claim-unsupported로 불합격한다", () => {
  const verdict = checkFacts([claim("number", "5억")], canonical);
  assert.equal(verdict.gate, "fact");
  assert.equal(verdict.passed, false);
  assert.equal(verdict.violations[0]?.rule, "claim-unsupported");
});

test("정본에 없는 기간과 회사명도 각각 불합격한다", () => {
  const period = checkFacts([claim("period", "2019.05")], canonical);
  const company = checkFacts([claim("company", "구글코리아")], canonical);
  assert.equal(period.passed, false);
  assert.equal(company.passed, false);
  assert.equal(period.violations[0]?.rule, "claim-unsupported");
  assert.equal(company.violations[0]?.rule, "claim-unsupported");
});

test("정본과 일치하는 claim만 있으면 통과한다", () => {
  const verdict = checkFacts(
    [claim("number", "30,000,000"), claim("number", "15%"), claim("period", "2023년 3월"), claim("company", "네이버")],
    canonical,
  );
  assert.equal(verdict.passed, true);
  assert.deepEqual(verdict.violations, []);
});

test("심은 오류 골든 케이스 전부를 차단한다", () => {
  const seeded = [
    claim("number", "5억"),
    claim("number", "99%"),
    claim("number", "2.5배"),
    claim("period", "2019.05"),
    claim("period", "2024년 12월"),
    claim("company", "구글코리아"),
    claim("company", "(주)쿠팡"),
  ];
  assert.ok(seeded.length >= 6);
  for (const fabricated of seeded) {
    const verdict = checkFacts([fabricated], canonical);
    assert.equal(verdict.passed, false, fabricated.value);
    assert.equal(verdict.violations.length, 1, fabricated.value);
  }
});
