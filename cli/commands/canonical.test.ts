import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { CanonicalCheck, ChangeRequest } from "../../src/canonical-guard/index.ts";
import { UsageError } from "../io.ts";
import { run } from "./canonical.ts";

const setup = () => {
  const dir = mkdtempSync(join(tmpdir(), "canonical-"));
  const cv = join(dir, "cv.md");
  writeFileSync(cv, "# CV\n- 월 추론 비용 38% 절감\n");
  return { dir, cv, fingerprintFile: join(dir, "state", "cv.fingerprint") };
};

test("확정 전에는 unconfirmed로 막힌다", async () => {
  const { cv, fingerprintFile } = setup();
  assert.deepEqual((await run(["check", cv, fingerprintFile])) as CanonicalCheck, {
    status: "blocked",
    reason: "unconfirmed",
  });
});

test("--yes 없는 confirm은 UsageError이고 파일을 만들지 않는다", async () => {
  const { cv, fingerprintFile } = setup();
  await assert.rejects(run(["confirm", cv, fingerprintFile]), UsageError);
  assert.equal(existsSync(fingerprintFile), false);
});

test("confirm --yes 후 check는 ok, 파일을 고치면 changed로 막힌다", async () => {
  const { cv, fingerprintFile } = setup();
  const confirmed = (await run(["confirm", cv, fingerprintFile, "--yes"])) as { status: string; fingerprint: string };
  assert.equal(confirmed.status, "confirmed");
  assert.ok(confirmed.fingerprint.length > 0);
  assert.deepEqual((await run(["check", cv, fingerprintFile])) as CanonicalCheck, { status: "ok" });
  writeFileSync(cv, "# CV\n- 월 추론 비용 99% 절감\n");
  assert.deepEqual((await run(["check", cv, fingerprintFile])) as CanonicalCheck, {
    status: "blocked",
    reason: "changed",
  });
});

test("propose는 두 파일을 바꾸지 않고 지어낸 수치를 factChanges add로 보고한다", async () => {
  const { dir, cv } = setup();
  const proposed = join(dir, "proposed.md");
  writeFileSync(proposed, "# CV\n- 월 추론 비용 38% 절감\n- p95 120ms 달성\n");
  const cvBefore = readFileSync(cv);
  const proposedBefore = readFileSync(proposed);
  const result = (await run(["propose", cv, proposed])) as ChangeRequest;
  assert.ok(result.factChanges.some((change) => change.op === "add" && change.value.startsWith("120ms")));
  assert.deepEqual(readFileSync(cv), cvBefore);
  assert.deepEqual(readFileSync(proposed), proposedBefore);
});

test("알 수 없는 하위 명령은 UsageError다", async () => {
  await assert.rejects(run(["wipe"]), UsageError);
});

test("canonical은 main을 통해 JSON을 낸다", () => {
  const { cv, fingerprintFile } = setup();
  const result = spawnSync("node", ["cli/main.ts", "canonical", "check", cv, fingerprintFile], { encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as CanonicalCheck).status, "blocked");
});
