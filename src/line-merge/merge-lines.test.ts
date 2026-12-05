import assert from "node:assert/strict";
import { test } from "node:test";
import type { Block } from "../shared/document/block.ts";
import type { JoinScorer } from "./join-scorer.ts";
import { mergeBrokenLines } from "./merge-lines.ts";

const block = (id: string, text: string, page = 1): Block => ({
  id,
  page,
  text,
  source: "text-layer",
  quote: `q-${id}`,
});

const glue: JoinScorer = () => ({ spaced: 0, merged: 1 });
const tie: JoinScorer = () => ({ spaced: 1, merged: 1 });
const never: JoinScorer = () => ({ spaced: 1, merged: 0 });
const full = "가나다라마바사아자차";

test("0.7 미만 길이의 줄은 다음 줄을 잇지 않는다", () => {
  const out = mergeBrokenLines([block("a", "가나다라마바"), block("b", full)], glue);
  assert.equal(out.length, 2);
});

test("0.7 이상 길이의 줄은 다음 줄을 잇는다", () => {
  const out = mergeBrokenLines([block("a", "가나다라마바사"), block("b", full)], glue);
  assert.equal(out.length, 1);
  assert.equal(out[0]?.text, `가나다라마바사${full}`);
});

for (const ending of [".", "!", "?", "。", "…"]) {
  test(`문장 종결 문자 ${ending} 로 끝나면 병합하지 않는다`, () => {
    const out = mergeBrokenLines([block("a", `가나다라마바사아자${ending}`), block("b", full)], glue);
    assert.equal(out.length, 2);
  });
}

for (const marker of ["-", "•", "·", "▪", "○", "※", "*", "1.", "12)"]) {
  test(`불릿 ${marker} 로 시작하면 병합하지 않는다`, () => {
    const out = mergeBrokenLines([block("a", full), block("b", `${marker} 가나다라마바사아자차`)], glue);
    assert.equal(out.length, 2);
  });
}

test("페이지가 다르면 병합하지 않는다", () => {
  const out = mergeBrokenLines([block("a", full, 1), block("b", full, 2)], glue);
  assert.equal(out.length, 2);
});

test("연쇄 병합이 가능하다", () => {
  const out = mergeBrokenLines([block("a", full), block("b", full), block("c", "가나다")], glue);
  assert.equal(out.length, 1);
  assert.equal(out[0]?.id, "a");
  assert.equal(out[0]?.text, `${full}${full}가나다`);
});

test("병합된 quote는 개행으로 연결된다", () => {
  const out = mergeBrokenLines([block("a", full), block("b", full)], glue);
  assert.equal(out[0]?.quote, "q-a\nq-b");
  assert.equal(out[0]?.source, "text-layer");
});

test("merged 점수가 strictly 크지 않으면(동점) 공백으로 잇는다", () => {
  assert.equal(mergeBrokenLines([block("a", full), block("b", full)], tie)[0]?.text, `${full} ${full}`);
  assert.equal(mergeBrokenLines([block("a", full), block("b", full)], never)[0]?.text, `${full} ${full}`);
});

test("한글이 아닌 경계는 점수와 무관하게 공백으로 잇는다", () => {
  const out = mergeBrokenLines([block("a", "가나다라마바사아자 RAG"), block("b", "파이프라인을 설계해서")], glue);
  assert.equal(out[0]?.text, "가나다라마바사아자 RAG 파이프라인을 설계해서");
});

test("병합 대상이 없는 블록은 그대로 반환된다", () => {
  const input = [block("a", "짧"), block("b", full)];
  assert.deepEqual(mergeBrokenLines(input, glue), input);
});

test("누적 텍스트가 길어져도 짧은 물리 줄에서 연쇄가 멈춘다", () => {
  const out = mergeBrokenLines(
    [block("a", full), block("b", full), block("c", "가나다"), block("d", full)],
    glue,
  );
  assert.equal(out.length, 2);
  assert.equal(out[0]?.text, `${full}${full}가나다`);
  assert.equal(out[1]?.id, "d");
});

test("마지막 물리 줄이 가득 차 있으면 계속 이어진다", () => {
  const out = mergeBrokenLines(
    [block("a", full), block("b", full), block("c", full), block("d", "가나다")],
    glue,
  );
  assert.equal(out.length, 1);
  assert.equal(out[0]?.text, `${full}${full}${full}가나다`);
});
