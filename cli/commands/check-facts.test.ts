import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Claim, ClaimKind } from "../../src/shared/claim/claim.ts";
import type { Verdict } from "../../src/shared/verdict/verdict.ts";
import { run } from "./check-facts.ts";

const claim = (kind: ClaimKind, value: string): Claim => ({ kind, value, normalized: "", blockId: "b" });

const writeTemp = (name: string, value: unknown): string => {
  const path = join(mkdtempSync(join(tmpdir(), "check-facts-")), name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

const canonical = [claim("number", "38%"), claim("company", "(주)네이버")];

test("정본에 있는 수치는 통과한다", async () => {
  const verdict = (await run([
    writeTemp("claims.json", [claim("number", "38%")]),
    writeTemp("canonical.json", canonical),
  ])) as Verdict;
  assert.equal(verdict.passed, true);
});

test("정본에 없는 수치는 claim-unsupported로 실패한다", async () => {
  const verdict = (await run([
    writeTemp("claims.json", { claims: [claim("number", "99%")] }),
    writeTemp("canonical.json", { claims: canonical }),
  ])) as Verdict;
  assert.equal(verdict.passed, false);
  assert.equal(verdict.violations[0]?.rule, "claim-unsupported");
});

test("별칭 파일이 회사명을 동치로 만든다", async () => {
  const claims = writeTemp("claims.json", [claim("company", "NAVER")]);
  const canonicalPath = writeTemp("canonical.json", canonical);
  const without = (await run([claims, canonicalPath])) as Verdict;
  const aliases = writeTemp("aliases.json", [["네이버", "NAVER"]]);
  const withAliases = (await run([claims, canonicalPath, "--aliases", aliases])) as Verdict;
  assert.equal(without.passed, false);
  assert.equal(withAliases.passed, true);
});

test("check-facts는 main을 통해 JSON을 낸다", () => {
  const result = spawnSync(
    "node",
    [
      "cli/main.ts",
      "check-facts",
      writeTemp("claims.json", [claim("number", "38%")]),
      writeTemp("canonical.json", canonical),
    ],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as Verdict).gate, "fact");
});
