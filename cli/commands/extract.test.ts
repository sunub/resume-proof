import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import type { Block } from "../../src/shared/document/block.ts";
import { run } from "./extract.ts";

const G01 = "golden/pdf/g01-resume-row-pair.pdf";
const G07 = "golden/pdf/g07-scanned-image-only.pdf";
const G10 = "golden/pdf/g10-hyphenless-wrap.pdf";

type ExtractResult = { verdict: string; guidance: string; blocks: Block[] };

test("g01 추출 결과에 정답 수치가 들어 있다", async () => {
  const result = (await run([G01])) as ExtractResult;
  const text = result.blocks.map((block) => block.text).join("\n");
  assert.equal(result.verdict, "TEXT_OK");
  assert.ok(text.includes("0.65"));
  assert.ok(text.includes("38%"));
});

test("--raw는 병합하지 않아 g10에서 블록이 더 많다", async () => {
  const merged = (await run([G10])) as ExtractResult;
  const raw = (await run([G10, "--raw"])) as ExtractResult;
  assert.ok(raw.blocks.length > merged.blocks.length);
});

test("이미지 PDF는 안내문과 함께 거절된다", async () => {
  await assert.rejects(run([G07]), /이미지 PDF/);
});

test("extract는 main을 통해 JSON을 낸다", () => {
  const result = spawnSync("node", ["cli/main.ts", "extract", G01], { encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as ExtractResult).verdict, "TEXT_OK");
});
