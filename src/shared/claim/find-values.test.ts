import assert from "node:assert/strict";
import { test } from "node:test";
import { findNumbers, findPeriods } from "./find-values.ts";

test("정량 수치는 단위가 있거나 소수·천 단위 구분이 있는 값만 찾는다", () => {
  assert.deepEqual(findNumbers("검색 정확도(MRR)를 0.65에서 0.83으로 개선했습니다."), ["0.65", "0.83"]);
  assert.deepEqual(findNumbers("응답 지연 p95를 1.2초에서 0.4초로 단축했고 월 추론 비용을 38% 절감했습니다."), ["1.2초", "0.4초", "38%"]);
  assert.deepEqual(findNumbers("평가 데이터셋 120건을 구축하고 장애를 월 14건에서 3건으로 줄였습니다."), ["120건", "14건", "3건"]);
  assert.deepEqual(findNumbers("정산 시간을 6시간에서 55분으로 단축했습니다."), ["6시간", "55분"]);
});

test("한국어 금액 표기와 천 단위 구분을 찾는다", () => {
  assert.deepEqual(findNumbers("연 매출 3천5백만 원, 누적 3,500만 원"), ["3천5백만 원", "3,500만 원"]);
});

test("단위 없는 정수와 제품명 속 숫자는 수치로 보지 않는다", () => {
  assert.deepEqual(findNumbers("p95 지표와 RAG v2 Kotlin 에서 회귀 평가"), []);
});

test("기간은 연월과 연월일을 찾고 수치로는 세지 않는다", () => {
  const text = "2022.03 - 현재, 2019.01 - 2022.02, 2023년 3월 15일, 2021-07-01";
  assert.deepEqual(findPeriods(text), ["2022.03", "2019.01", "2022.02", "2023년 3월 15일", "2021-07-01"]);
  assert.deepEqual(findNumbers(text), []);
});

test("공백 없는 기간 범위도 두 개의 기간으로 찾는다", () => {
  assert.deepEqual(findPeriods("2019.01-2022.02"), ["2019.01", "2022.02"]);
});
