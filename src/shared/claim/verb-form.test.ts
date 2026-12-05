import assert from "node:assert/strict";
import { test } from "node:test";
import { buildVerbFormPattern } from "./verb-form.ts";

const pattern = buildVerbFormPattern(["설계", "개발", "지원"]);

test("어간 뒤에 활용 어미가 오면 일치한다", () => {
  assert.ok(pattern.test("설계했습니다"));
  assert.ok(pattern.test("개발하여"));
  assert.ok(pattern.test("설계함"));
});

test("어간 뒤에 명사형 경계가 오면 일치한다", () => {
  assert.ok(pattern.test("설계"));
  assert.ok(pattern.test("설계 및 구축"));
  assert.ok(pattern.test("개발을 맡음"));
  assert.ok(pattern.test("설계/개발"));
  assert.ok(pattern.test("(설계)"));
  assert.ok(pattern.test("개발·운영"));
});

test("어간 뒤에 자, 서, 체 같은 다른 음절이 오면 일치하지 않는다", () => {
  assert.ok(!pattern.test("백엔드 개발자"));
  assert.ok(!pattern.test("지원서"));
  assert.ok(!pattern.test("지원서 작성"));
  assert.ok(!buildVerbFormPattern(["구현"]).test("구현체"));
});

test("첫 번째 그룹이 어간이다", () => {
  assert.equal(buildVerbFormPattern(["설계"]).exec("RAG 설계 및 구축")?.[1], "설계");
});
