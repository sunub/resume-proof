import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { createKiwiScorer, mergeBrokenLines } from "../../src/line-merge/index.ts";
import { extractBlocks } from "../../src/pdf-ingest/index.ts";
import type { Block } from "../../src/shared/document/block.ts";

const root = resolve(import.meta.dirname, "../..");
const scorer = await createKiwiScorer();
const headings = new Set(["한도윤", "경력", "(주)가상테크"]);

test("어절 중간에서 끊긴 줄(있/습니다)은 하나의 어절로 병합된다", async () => {
  const bytes = new Uint8Array(readFileSync(resolve(root, "golden/pdf/g10-hyphenless-wrap.pdf")));
  const truth = JSON.parse(
    readFileSync(resolve(root, "golden/pdf/g10-hyphenless-wrap.truth.json"), "utf8"),
  ) as { originalSentences: string[] };
  const merged = mergeBrokenLines(await extractBlocks(bytes), scorer).filter(
    (block) => !headings.has(block.text.normalize("NFC")),
  );
  assert.equal(merged.length, truth.originalSentences.length);
  assert.deepEqual(
    merged.map((block) => block.text.normalize("NFC")),
    truth.originalSentences.map((sentence) => sentence.normalize("NFC")),
  );
});

test("layout이 붙은 g10 줄도 기하 규칙으로 원문 문장에 병합된다", async () => {
  const bytes = new Uint8Array(readFileSync(resolve(root, "golden/pdf/g10-hyphenless-wrap.pdf")));
  const truth = JSON.parse(
    readFileSync(resolve(root, "golden/pdf/g10-hyphenless-wrap.truth.json"), "utf8"),
  ) as { originalSentences: string[] };
  const blocks = await extractBlocks(bytes);
  assert.ok(blocks.every((block) => block.layout !== undefined));
  const merged = mergeBrokenLines(blocks, scorer)
    .map((block) => block.text.normalize("NFC"))
    .filter((text) => !headings.has(text));
  assert.deepEqual(
    merged,
    truth.originalSentences.map((sentence) => sentence.normalize("NFC")),
  );
});

test("정상 어절 경계(시켜/이미지)는 병합되지 않는다", () => {
  const make = (id: string, text: string): Block => ({ id, page: 1, text, source: "text-layer", quote: text });
  const merged = mergeBrokenLines(
    [make("a", "문서 속 텍스트를 추출하도록 시켜"), make("b", "이미지 파일에서 글자를 읽는다")],
    scorer,
  );
  assert.equal(merged.length, 1);
  assert.ok(merged[0]?.text.includes("시켜 이미지"));
});
