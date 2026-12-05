import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { extractBlocks } from "../../src/pdf-ingest/index.ts";

const root = new URL("../../", import.meta.url);
const load = (name: string) => new Uint8Array(readFileSync(new URL(`golden/pdf/${name}`, root)));

type Truth = {
  claims: { values: string[] }[];
  mustKeepAdjacent: { anchor: string; followedBy: string }[];
};

test("텍스트 PDF를 넣으면 쪽 번호와 원문 인용이 붙은 Block이 나온다", async () => {
  const blocks = await extractBlocks(load("g01-resume-row-pair.pdf"));
  const truth = JSON.parse(
    readFileSync(new URL("golden/pdf/g01-resume-row-pair.truth.json", root), "utf8"),
  ) as Truth;
  const joined = blocks.map((block) => block.text).join("\n");
  for (const claim of truth.claims) {
    for (const value of claim.values) assert.ok(joined.includes(value), value);
  }
  for (const { anchor, followedBy } of truth.mustKeepAdjacent) {
    const head = followedBy.slice(0, 10);
    const found = blocks.some((block, index) => {
      const pair = `${block.text}\n${blocks[index + 1]?.text ?? ""}`;
      return pair.includes(anchor) && pair.includes(head);
    });
    assert.ok(found, anchor);
  }

  await assert.rejects(extractBlocks(load("g07-scanned-image-only.pdf")));
  const partial = await extractBlocks(load("g08-partial-scan.pdf"));
  assert.ok(partial.length > 0);
  assert.ok(partial.every((block) => block.page === 1));

  const pages = blocks.map((block) => block.page);
  assert.deepEqual(
    pages,
    [...pages].sort((a, b) => a - b),
  );
});

test("모든 Block은 source가 text-layer이고 같은 파일에서 id가 중복되지 않는다", async () => {
  for (const name of [
    "g01-resume-row-pair.pdf",
    "g03-resume-single-link.pdf",
    "g04-resume-letterspaced.pdf",
  ]) {
    const blocks = await extractBlocks(load(name));
    assert.ok(blocks.length > 0, name);
    for (const block of blocks) {
      assert.equal(block.source, "text-layer");
      assert.ok(block.page >= 1);
      assert.ok(block.quote.length > 0);
    }
    assert.equal(new Set(blocks.map((block) => block.id)).size, blocks.length, name);
  }
});

test("블록은 위에서 아래로 읽는 순서로 반환된다", async () => {
  const blocks = await extractBlocks(load("g01-resume-row-pair.pdf"));
  const indexOf = (needle: string) => blocks.findIndex((block) => block.text.includes(needle));

  const name = indexOf("한도윤");
  const firstPeriod = indexOf("2022.03 - 현재");
  const firstCompany = indexOf("(주)가상테크");
  const secondPeriod = indexOf("2019.01 - 2022.02");
  const secondCompany = indexOf("(주)예시소프트");

  for (const index of [name, firstPeriod, firstCompany, secondPeriod, secondCompany]) {
    assert.ok(index >= 0);
  }
  assert.ok(name < firstPeriod);
  assert.ok(firstPeriod <= firstCompany);
  assert.ok(firstCompany < secondPeriod);
  assert.ok(secondPeriod <= secondCompany);
});
