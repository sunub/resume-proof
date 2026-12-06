import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { CrossCheckResult, Project } from "../../src/cross-check/index.ts";
import { run } from "./cross-check.ts";

const writeTemp = (name: string, value: unknown): string => {
  const path = join(mkdtempSync(join(tmpdir(), "cross-check-")), name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

const projects = (value: number): Project[] => [
  { name: "알파", figures: [{ label: "정확도", values: [1, value], source: "s" }] },
];

test("배열과 { projects } 두 입력 형태를 모두 읽는다", async () => {
  const result = (await run([
    writeTemp("resume.json", projects(2)),
    writeTemp("portfolio.json", { projects: projects(2) }),
  ])) as CrossCheckResult;
  assert.equal(result.passed, true);
  assert.equal(result.coverage.supported, 1);
});

test("값이 다르면 불합격이다", async () => {
  const result = (await run([
    writeTemp("resume.json", projects(2)),
    writeTemp("portfolio.json", projects(3)),
  ])) as CrossCheckResult;
  assert.equal(result.passed, false);
});

test("cross-check는 main을 통해 JSON을 낸다", () => {
  const result = spawnSync(
    "node",
    ["cli/main.ts", "cross-check", writeTemp("a.json", projects(2)), writeTemp("b.json", projects(2))],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as CrossCheckResult).passed, true);
});

test("인자가 없으면 사용법 오류로 종료 코드 2를 낸다", () => {
  const result = spawnSync("node", ["cli/main.ts", "cross-check"], { encoding: "utf8" });
  assert.equal(result.status, 2);
});
