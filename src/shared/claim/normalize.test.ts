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
