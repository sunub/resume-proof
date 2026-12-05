import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkCanonical,
  fingerprint,
  loadConfirmedFingerprint,
  proposeChange,
  saveConfirmedFingerprint,
} from "./index.ts";

test("fingerprint는 UTF-8 SHA-256 소문자 hex다", () => {
  assert.equal(
    fingerprint("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("checkCanonical은 미확인, 변경, 일치를 구분한다", () => {
  const confirmed = fingerprint("a");
  assert.deepEqual(checkCanonical("a", undefined), {
    status: "blocked",
    reason: "unconfirmed",
  });
  assert.deepEqual(checkCanonical("b", confirmed), {
    status: "blocked",
    reason: "changed",
  });
  assert.deepEqual(checkCanonical("a", confirmed), { status: "ok" });
});

test("proposeChange는 동일한 입력에 빈 diff를 준다", () => {
  const result = proposeChange("a\nb", "a\nb");
  assert.deepEqual(result.diff, []);
  assert.deepEqual(result.factChanges, []);
  assert.equal(result.status, "pending");
});

test("proposeChange는 추가와 삭제 줄만 diff에 담는다", () => {
  const result = proposeChange("a\nb\nc", "a\nc\nd");
  assert.deepEqual(result.diff, [
    { op: "remove", line: "b" },
    { op: "add", line: "d" },
  ]);
});

test("proposeChange는 숫자와 기간을 양쪽에서 각각 추출한다", () => {
  const result = proposeChange("2020.03 매출 10%", "2021년 4월 매출 10%\n12명");
  const values = result.factChanges.map((c) => `${c.op}:${c.kind}:${c.value}`);
  assert.ok(values.includes("remove:period:2020.03"));
  assert.ok(values.includes("add:period:2021년 4월"));
  assert.ok(values.includes("remove:number:10%"));
  assert.ok(values.includes("add:number:10%"));
  assert.ok(values.includes("add:number:12명"));
});

test("fingerprint-store는 없으면 undefined, 저장 후 값을 돌려준다", () => {
  const dir = mkdtempSync(join(tmpdir(), "cg-store-"));
  const file = join(dir, "nested", "fp.txt");
  assert.equal(loadConfirmedFingerprint(file), undefined);
  saveConfirmedFingerprint(file, "abc");
  assert.equal(readFileSync(file, "utf8"), "abc\n");
  assert.equal(loadConfirmedFingerprint(file), "abc");
});

test("fingerprint-store 외의 소스는 쓰기 API를 쓰지 않는다", () => {
  const dir = import.meta.dirname;
  const forbidden = [
    "writeFile",
    "appendFile",
    "rename",
    "unlink",
    "rm(",
    "createWriteStream",
  ];
  const sources = readdirSync(dir).filter(
    (name) =>
      name.endsWith(".ts") &&
      !name.endsWith(".test.ts") &&
      name !== "fingerprint-store.ts",
  );
  assert.ok(sources.length > 0);
  for (const name of sources) {
    const content = readFileSync(join(dir, name), "utf8");
    for (const word of forbidden) {
      assert.ok(!content.includes(word), `${name} contains ${word}`);
    }
  }
});
