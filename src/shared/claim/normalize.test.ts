import assert from "node:assert/strict";
import { test } from "node:test";
import type { ClaimKind } from "./claim.ts";
import { claimsEquivalent } from "./equivalence.ts";
import { normalizeValue } from "./normalize.ts";

const cases: [ClaimKind, string, string][] = [
  ["number", "3천만", "30000000"],
  ["number", "30,000,000", "30000000"],
  ["number", "30000000", "30000000"],
  ["number", "2.5배", "2.5x"],
  ["number", "15%", "15%"],
  ["number", "120ms", "120ms"],
  ["number", "1.2억", "120000000"],
  ["number", "5만", "50000"],
  ["number", "3만 명", "30000명"],
  ["number", "12건", "12건"],
  ["period", "2023.03", "2023-03"],
  ["period", "2023-03", "2023-03"],
  ["period", "2023년 3월", "2023-03"],
  ["period", "2023/3", "2023-03"],
  ["period", "2023", "2023"],
  ["number", "3천5백만", "35000000"],
  ["number", "3500만", "35000000"],
  ["number", "35,000,000", "35000000"],
  ["number", "1억2천만", "120000000"],
  ["number", "2억5천만", "250000000"],
  ["number", "3,500만", "35000000"],
  ["number", "38%", "38%"],
  ["number", "1.2초", "1.2초"],
  ["number", "2배", "2x"],
  ["period", "2023.03.15", "2023-03"],
  ["period", "2023-03-15", "2023-03"],
  ["period", "2023년 3월 15일", "2023-03"],
  ["period", "2023/3/5", "2023-03"],
  ["period", "분기 말", "분기 말"],
  ["number", "abc 3천", "abc3천"],
  ["company", "  (주) Naver  Labs ", "naver labs"],
  ["company", "㈜카카오", "카카오"],
  ["company", "주식회사 토스", "토스"],
  ["role-verb", "  Led ", "led"],
  ["tech", " TypeScript ", "typescript"],
];

for (const [kind, value, expected] of cases) {
  test(`normalizeValue(${kind}, ${value}) → ${expected}`, () => {
    assert.equal(normalizeValue(kind, value), expected);
  });
}

const claim = (kind: ClaimKind, value: string) => ({ kind, value, normalized: "", blockId: "b" });

test("같은 종류이고 정규화 값이 같으면 동치다", () => {
  assert.equal(claimsEquivalent(claim("number", "3천만"), claim("number", "30,000,000")), true);
});

test("새 정규화 형태에서도 다른 값은 동치가 아니다", () => {
  assert.notEqual(normalizeValue("number", "3천5백만"), normalizeValue("number", "3천만"));
  assert.notEqual(normalizeValue("period", "2023.03.15"), normalizeValue("period", "2023.04"));
  assert.notEqual(normalizeValue("number", "1억2천만"), normalizeValue("number", "1억"));
  assert.notEqual(normalizeValue("period", "2023.0315"), normalizeValue("period", "2023.03"));
});

test("종류가 다르면 동치가 아니다", () => {
  assert.equal(claimsEquivalent(claim("number", "2023"), claim("period", "2023")), false);
});

test("회사는 같은 별칭 그룹이면 동치다", () => {
  const aliases = [["네이버", "NAVER"]];
  assert.equal(claimsEquivalent(claim("company", "(주)네이버"), claim("company", "naver"), aliases), true);
  assert.equal(claimsEquivalent(claim("company", "네이버"), claim("company", "카카오"), aliases), false);
});

test("별칭 그룹은 회사에만 적용된다", () => {
  assert.equal(claimsEquivalent(claim("tech", "a"), claim("tech", "b"), [["a", "b"]]), false);
});
