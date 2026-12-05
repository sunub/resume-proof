import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Claim } from "../../src/shared/claim/claim.ts";
import { run as extract } from "./extract.ts";
import { run } from "./claims.ts";

const G01 = "golden/pdf/g01-resume-row-pair.pdf";

type ClaimsResult = { claims: Claim[]; unmatched: { kind: string; value: string }[] };

const writeTemp = (name: string, value: unknown): string => {
  const path = join(mkdtempSync(join(tmpdir(), "claims-")), name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

const extractedBlocks = async (): Promise<unknown> => (await extract([G01, "--raw"])) as { blocks: unknown };

test("extract 결과에서 수치 Claim이 나오고 supplied가 없으면 unmatched는 비어 있다", async () => {
  const result = (await run([writeTemp("blocks.json", await extractedBlocks())])) as ClaimsResult;
  assert.ok(result.claims.some((claim) => claim.kind === "number" && claim.value === "38%"));
  assert.deepEqual(result.unmatched, []);
});

test("제공된 회사는 붙고 없는 회사는 unmatched로 간다", async () => {
  const blocks = writeTemp("blocks.json", await extractedBlocks());
  const supplied = writeTemp("supplied.json", [
    { kind: "company", value: "(주)가상테크" },
    { kind: "company", value: "(주)없는회사" },
  ]);
  const result = (await run([blocks, "--supplied", supplied])) as ClaimsResult;
  assert.ok(result.claims.some((claim) => claim.kind === "company" && claim.value === "(주)가상테크"));
  assert.deepEqual(result.unmatched, [{ kind: "company", value: "(주)없는회사" }]);
});

test("bare 배열 블록 파일도 받는다", async () => {
  const wrapped = (await extractedBlocks()) as { blocks: unknown[] };
  const result = (await run([writeTemp("blocks.json", wrapped.blocks)])) as ClaimsResult;
  assert.ok(result.claims.length > 0);
});

test("claims는 main을 통해 JSON을 낸다", async () => {
  const blocks = writeTemp("blocks.json", await extractedBlocks());
  const result = spawnSync("node", ["cli/main.ts", "claims", blocks], { encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.ok(Array.isArray((JSON.parse(result.stdout) as ClaimsResult).claims));
});
