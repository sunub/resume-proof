import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const run = (args: string[]) =>
  spawnSync("node", ["cli/main.ts", ...args], { cwd: import.meta.dirname + "/..", encoding: "utf8" });

test("알 수 없는 명령은 사용법을 stderr로 내고 종료 코드 2를 반환한다", () => {
  const result = run(["nope"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /usage: node cli\/main\.ts/);
  assert.equal(result.stdout, "");
});

test("명령이 없으면 종료 코드 2를 반환한다", () => {
  assert.equal(run([]).status, 2);
});
