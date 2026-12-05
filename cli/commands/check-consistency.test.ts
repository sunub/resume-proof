import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { ConsistencyResult } from "../../src/consistency/index.ts";
import type { Claim, ClaimKind } from "../../src/shared/claim/claim.ts";
import { run } from "./check-consistency.ts";

const claim = (kind: ClaimKind, value: string): Claim => ({ kind, value, normalized: "", blockId: "b" });

const writeTemp = (name: string, value: unknown): string => {
  const path = join(mkdtempSync(join(tmpdir(), "check-consistency-")), name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

test("포트폴리오에만 있는 수치는 number-mismatch다", async () => {
  const result = (await run([
    writeTemp("resume.json", [claim("number", "38%")]),
    writeTemp("portfolio.json", { claims: [claim("number", "38%"), claim("number", "70%")] }),
  ])) as ConsistencyResult;
  assert.equal(result.verdict.passed, false);
  assert.deepEqual(
    result.verdict.violations.map((violation) => violation.rule),
    ["number-mismatch"],
  );
});

test("이력서보다 강한 역할 동사는 role-verb-stronger다", async () => {
  const result = (await run([
    writeTemp("resume.json", [claim("role-verb", "개발")]),
    writeTemp("portfolio.json", [claim("role-verb", "주도")]),
  ])) as ConsistencyResult;
  assert.equal(result.verdict.violations[0]?.rule, "role-verb-stronger");
});

test("별칭 파일이 회사명 불일치를 없앤다", async () => {
  const resume = writeTemp("resume.json", [claim("company", "네이버")]);
  const portfolio = writeTemp("portfolio.json", [claim("company", "NAVER")]);
  const without = (await run([resume, portfolio])) as ConsistencyResult;
  const aliases = writeTemp("aliases.json", [["네이버", "NAVER"]]);
  const withAliases = (await run([resume, portfolio, "--aliases", aliases])) as ConsistencyResult;
  assert.equal(without.verdict.passed, false);
  assert.equal(withAliases.verdict.passed, true);
});

test("check-consistency는 main을 통해 JSON을 낸다", () => {
  const result = spawnSync(
    "node",
    [
      "cli/main.ts",
      "check-consistency",
      writeTemp("resume.json", [claim("number", "38%")]),
      writeTemp("portfolio.json", [claim("number", "38%")]),
    ],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as ConsistencyResult).verdict.gate, "consistency");
});
