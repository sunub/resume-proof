import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildLines, buildLineTexts, extractBlocks, type PositionedItem } from "./extract-blocks.ts";

const item = (str: string, x: number, y: number, width = 10, height = 10): PositionedItem => ({
  str,
  x,
  y,
  width,
  height,
});

test("y가 큰 줄이 먼저 오고 줄 안은 x 오름차순이다", () => {
  const lines = buildLineTexts([item("B", 30, 100), item("C", 0, 50), item("A", 0, 100)]);
  assert.deepEqual(lines, ["A B", "C"]);
});

test("baseline 차이가 3pt 이하면 같은 줄이다", () => {
  assert.deepEqual(buildLineTexts([item("A", 0, 100), item("B", 10, 97)]), ["AB"]);
  assert.deepEqual(buildLineTexts([item("A", 0, 100), item("B", 10, 96.5)]), ["A", "B"]);
});

test("틈이 높이의 0.25배를 넘을 때만 공백을 넣는다", () => {
  assert.deepEqual(buildLineTexts([item("가", 0, 10), item("나", 12, 10)]), ["가나"]);
  assert.deepEqual(buildLineTexts([item("가", 0, 10), item("나", 13, 10)]), ["가 나"]);
});

test("이미 공백이 붙은 경계에는 공백을 더하지 않는다", () => {
  assert.deepEqual(buildLineTexts([item("a ", 0, 10), item("b", 50, 10)]), ["a b"]);
  assert.deepEqual(buildLineTexts([item("a", 0, 10), item(" b", 50, 10)]), ["a b"]);
});

test("빈 문자열과 공백뿐인 항목은 무시한다", () => {
  assert.deepEqual(buildLineTexts([item("", 0, 10), item("  ", 5, 10), item("x", 20, 40)]), ["x"]);
});

test("줄 layout은 왼쪽·오른쪽 끝, 최대 높이, 높이 차이를 소수 한 자리로 담는다", () => {
  const [line] = buildLines([item("가", 50.04, 100, 10, 10), item("나", 70, 99, 12.36, 12.04)]);
  assert.deepEqual(line?.layout, { left: 50, right: 82.4, height: 12, heightSpread: 2 });
});

test("g01의 모든 줄 Block에 layout이 붙는다", async () => {
  const bytes = new Uint8Array(
    readFileSync(new URL("../../golden/pdf/g01-resume-row-pair.pdf", import.meta.url)),
  );
  const blocks = await extractBlocks(bytes);
  assert.ok(blocks.length > 0);
  for (const block of blocks) {
    assert.ok(block.layout, block.id);
    assert.ok(block.layout.right > block.layout.left, block.id);
    assert.ok(block.layout.height > 0, block.id);
  }
});
