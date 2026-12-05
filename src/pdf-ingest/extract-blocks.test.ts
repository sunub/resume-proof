import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLineTexts, type PositionedItem } from "./extract-blocks.ts";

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
