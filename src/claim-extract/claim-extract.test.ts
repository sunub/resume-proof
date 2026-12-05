import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import type { Block } from "../shared/document/block.ts";
import { normalizeValue } from "../shared/claim/normalize.ts";
import { attachSuppliedClaims } from "./attach-supplied-claims.ts";
import { extractClaims } from "./extract-claims.ts";

type Truth = { pairs: { period: string; bullets: string[] }[]; claims: { values: string[] }[] };

const truth: Truth = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "../../golden/pdf/g01-resume-row-pair.truth.json"), "utf8"),
);

const block = (id: string, text: string): Block => ({ id, page: 1, text, source: "text-layer", quote: text });

const truthBlocks = truth.pairs.flatMap((pair, pairIndex) =>
  pair.bullets.map((bullet, index) => block(`b${pairIndex}-${index}`, bullet)),
);

test("골든 진실값의 모든 수치가 number Claim으로 추출된다", () => {
  const normalized = extractClaims(truthBlocks)
    .filter((claim) => claim.kind === "number")
    .map((claim) => claim.normalized);
  for (const value of truth.claims.flatMap((claim) => claim.values)) {
    assert.ok(normalized.includes(normalizeValue("number", value)), value);
  }
});

test("기간 텍스트에서 period Claim 2022.03이 나온다", () => {
  const claims = extractClaims([block("p", "2022.03 - 현재")]);
  const period = claims.find((claim) => claim.kind === "period");
  assert.equal(period?.value, "2022.03");
  assert.equal(period?.normalized, normalizeValue("period", "2022.03"));
  assert.equal(period?.blockId, "p");
});

test("블록 안에서 period, number, role-verb 순으로 나온다", () => {
  const kinds = extractClaims([block("x", "2022.03 부터 38% 개선했습니다")]).map((claim) => claim.kind);
  assert.deepEqual(kinds, ["period", "number", "role-verb"]);
});

const roleVerbs = (text: string): string[] =>
  extractClaims([block("r", text)])
    .filter((claim) => claim.kind === "role-verb")
    .map((claim) => claim.value);

test("역할 동사 어미가 붙은 어간만 role-verb다", () => {
  assert.deepEqual(roleVerbs("설계해"), ["설계"]);
  assert.deepEqual(roleVerbs("개선했습니다"), ["개선"]);
  assert.deepEqual(roleVerbs("주도하여"), ["주도"]);
});

test("개발자, 지원서, 참여자는 role-verb가 아니다", () => {
  assert.deepEqual(roleVerbs("백엔드 개발자"), []);
  assert.deepEqual(roleVerbs("지원서"), []);
  assert.deepEqual(roleVerbs("참여자"), []);
  assert.deepEqual(roleVerbs("구현체"), []);
});

test("명사형 역할 동사 줄도 role-verb로 잡는다", () => {
  assert.deepEqual(roleVerbs("RAG 파이프라인 설계 및 구축"), ["설계"]);
  assert.deepEqual(roleVerbs("지원서 작성").filter((value) => value === "지원"), []);
});

const blocks = [block("a", "Rust 로 서버를 작성"), block("b", "(주)가상 테크 에서 근무")];

test("제공된 Claim은 처음 포함하는 블록에 붙는다", () => {
  const result = attachSuppliedClaims(blocks, [{ kind: "tech", value: "Rust" }]);
  assert.deepEqual(result.claims, [{ kind: "tech", value: "Rust", normalized: "rust", blockId: "a" }]);
  assert.deepEqual(result.unmatched, []);
});

test("문서에 없는 값은 unmatched로 간다", () => {
  const result = attachSuppliedClaims(blocks, [{ kind: "tech", value: "Go" }]);
  assert.deepEqual(result.claims, []);
  assert.deepEqual(result.unmatched, [{ kind: "tech", value: "Go" }]);
});

test("공백, 대소문자, NFD 차이를 허용한다", () => {
  const result = attachSuppliedClaims(blocks, [
    { kind: "company", value: "(주)가상테크" },
    { kind: "tech", value: "RUST" },
    { kind: "company", value: "가상 테크".normalize("NFD") },
  ]);
  assert.deepEqual(result.unmatched, []);
  assert.deepEqual(result.claims.map((claim) => claim.blockId), ["b", "a", "b"]);
});
