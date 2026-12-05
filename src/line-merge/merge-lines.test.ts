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

const laid = (id: string, text: string, right: number, height = 10, heightSpread = 0): Block => ({
  ...block(id, text),
  layout: { left: 50, right, height, heightSpread },
});

const margin = ["m1", "m2", "m3", "m4"].map((id) => laid(id, "끝.", 550));

test("layout: 제목 줄(heightSpread 2)은 다음 본문 줄과 병합하지 않는다", () => {
  const out = mergeBrokenLines([...margin, laid("a", "제목 줄", 550, 12, 2), laid("b", "본문", 300)], glue);
  assert.equal(out.length, 6);
});

test("layout: 오른쪽 끝이 허용 범위 안이면 다음 본문 줄과 병합한다", () => {
  const out = mergeBrokenLines([...margin, laid("a", "짧은 본문", 505), laid("b", "이어지는 줄", 300)], glue);
  assert.equal(out.length, 5);
  assert.equal(out[4]?.text, "짧은 본문이어지는 줄");
  assert.deepEqual(out[4]?.layout, { left: 50, right: 300, height: 10, heightSpread: 0 });
});

test("layout: 오른쪽 끝이 pageRight보다 크게 짧으면 병합하지 않는다", () => {
  const out = mergeBrokenLines([...margin, laid("a", full, 400), laid("b", full, 300)], glue);
  assert.equal(out.length, 6);
});

test("layout: 높이가 2 다르면 병합하지 않는다", () => {
  const out = mergeBrokenLines([...margin, laid("a", "본문", 550, 10), laid("b", "본문", 300, 12)], glue);
  assert.equal(out.length, 6);
});

test("layout이 없으면 글자 수 규칙을 쓴다", () => {
  const out = mergeBrokenLines([laid("a", "가나다라마바사", 100), block("b", full)], glue);
  assert.equal(out.length, 1);
});

test("layout: 병합 뒤에도 연쇄가 이어진다", () => {
  const out = mergeBrokenLines(
    [...margin, laid("a", "가", 550), laid("b", "나", 548), laid("c", "다", 200), laid("d", "라", 300)],
    glue,
  );
  assert.equal(out.length, 6);
  assert.equal(out[4]?.text, "가나다");
  assert.equal(out[4]?.layout?.right, 200);
  assert.equal(out[5]?.id, "d");
});

test("마지막 물리 줄이 가득 차 있으면 계속 이어진다", () => {
  const out = mergeBrokenLines(
    [block("a", full), block("b", full), block("c", full), block("d", "가나다")],
    glue,
  );
  assert.equal(out.length, 1);
  assert.equal(out[0]?.text, `${full}${full}${full}가나다`);
});
