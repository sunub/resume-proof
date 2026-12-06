import assert from "node:assert/strict";
import { test } from "node:test";
import { crossCheck } from "./index.ts";
import type { Figure, Project } from "./types.ts";

const figure = (label: string, values: number[], extra: Partial<Figure> = {}): Figure => ({
  label,
  values,
  unit: "",
  source: "s",
  ...extra,
});

const project = (name: string, figures: Figure[], extra: Partial<Project> = {}): Project => ({
  name,
  figures,
  ...extra,
});

test("같은 숫자 쌍이 포트폴리오에 있으면 뒷받침으로 센다", () => {
  const result = crossCheck(
    [project("알파", [figure("검색 정확도", [0.4, 0.7])])],
    [project("알파", [figure("정확도", [0.4, 0.7])])],
  );
  assert.equal(result.passed, true);
  assert.deepEqual(result.coverage, { supported: 1, total: 1, ratio: 1 });
  assert.deepEqual(result.unsupported, []);
});

test("지표 이름이 같은데 값이 다르면 모순이다", () => {
  const result = crossCheck(
    [project("알파", [figure("색인 시간", [170, 99], { unit: "초" })])],
    [project("알파", [figure("색인 시간", [170, 120], { unit: "초" })])],
  );
  assert.equal(result.passed, false);
  assert.equal(result.contradictions.length, 1);
  assert.equal(result.contradictions[0]?.field, "figure");
});

test("단일 값은 지표 이름이 같을 때만 같은 대상으로 본다", () => {
  const result = crossCheck(
    [project("알파", [figure("오답 비율", [56], { unit: "%" })])],
    [project("알파", [figure("작업자 수", [56], { unit: "%" })])],
  );
  assert.equal(result.coverage.supported, 0);
  assert.equal(result.unsupported.length, 1);
});

test("이력서에만 있는 수치는 근거 없음 경고이며 불합격이 아니다", () => {
  const result = crossCheck(
    [project("알파", [figure("충족률", [77.5, 93], { unit: "%" })])],
    [project("알파", [figure("토큰", [137, 6.9], { unit: "K" })])],
  );
  assert.equal(result.passed, true);
  assert.equal(result.unsupported.length, 1);
  assert.equal(result.contradictions.length, 0);
});

test("포트폴리오에만 있는 수치는 상세화로 분류한다", () => {
  const result = crossCheck(
    [project("알파", [figure("정확도", [0.4, 0.7])])],
    [project("알파", [figure("정확도", [0.4, 0.7]), figure("토큰", [137, 6.9], { unit: "K" })])],
  );
  assert.equal(result.passed, true);
  assert.deepEqual(
    result.elaborated.map((item) => item.figure.label),
    ["토큰"],
  );
});

test("포트폴리오에 없는 프로젝트는 missingProjects에 담긴다", () => {
  const result = crossCheck([project("베타", [figure("정확도", [1, 2])])], []);
  assert.deepEqual(result.missingProjects, ["베타"]);
  assert.equal(result.unsupported.length, 1);
});

test("별칭으로 프로젝트를 짝짓는다", () => {
  const result = crossCheck(
    [project("alpha-app", [figure("정확도", [1, 2])], { aliases: ["알파"] })],
    [project("알파", [figure("정확도", [1, 2])])],
  );
  assert.deepEqual(result.missingProjects, []);
  assert.equal(result.coverage.supported, 1);
});

test("기간과 팀 인원이 다르면 모순이다", () => {
  const result = crossCheck(
    [project("알파", [], { period: "2026.04 - 2026.06", team: 6 })],
    [project("알파", [], { period: "2026.04 - 2026.05", team: 5 })],
  );
  assert.deepEqual(
    result.contradictions.map((item) => item.field),
    ["period", "team"],
  );
});

test("한쪽에만 기간이 있으면 비교하지 않는다", () => {
  const result = crossCheck([project("알파", [], { period: "2026.04" })], [project("알파", [])]);
  assert.equal(result.contradictions.length, 0);
});

test("전후 값과 퍼센트가 어긋나면 파생값 불일치로 불합격한다", () => {
  const result = crossCheck(
    [project("알파", [figure("오답", [69, 21], { unit: "건", percent: -69.6 })])],
    [project("알파", [figure("오답", [69, 21], { unit: "건", percent: -50 })])],
  );
  assert.equal(result.passed, false);
  assert.equal(result.derivedMismatches.length, 1);
  assert.equal(result.derivedMismatches[0]?.side, "portfolio");
});

test("반올림 범위 안의 퍼센트는 일치로 본다", () => {
  const result = crossCheck(
    [
      project("알파", [
        figure("오답", [69, 21], { percent: -69.6 }),
        figure("색인 시간", [170, 99], { percent: 42 }),
        figure("정확도", [0.325, 0.455], { percent: 40 }),
      ]),
    ],
    [],
  );
  assert.deepEqual(result.derivedMismatches, []);
});

test("퍼센트는 증감 방향 표기와 무관하게 크기로 비교한다", () => {
  const result = crossCheck([project("알파", [figure("절감", [170, 99], { percent: 42 })])], []);
  assert.deepEqual(result.derivedMismatches, []);
});

test("포트폴리오가 협업이라 밝힌 수치를 이력서가 단독처럼 쓰면 범위 경고를 낸다", () => {
  const result = crossCheck(
    [project("알파", [figure("판정 불일치", [0], { unit: "건", owner: "self" })])],
    [project("알파", [figure("판정 불일치", [0], { unit: "건", owner: "shared" })])],
  );
  assert.equal(result.passed, true);
  assert.equal(result.scopeWarnings.length, 1);
});

test("이력서도 협업이라 밝히면 범위 경고가 없다", () => {
  const result = crossCheck(
    [project("알파", [figure("판정 불일치", [0], { owner: "shared" })])],
    [project("알파", [figure("판정 불일치", [0], { owner: "shared" })])],
  );
  assert.equal(result.scopeWarnings.length, 0);
});

test("이력서의 퍼센트 단일 값은 포트폴리오 전후 값의 변화율과 같으면 뒷받침이다", () => {
  const result = crossCheck(
    [project("알파", [figure("과생성 오답 감소", [69.6], { unit: "%" })])],
    [project("알파", [figure("과생성 오답", [69, 21], { unit: "건", percent: -69.6 })])],
  );
  assert.equal(result.coverage.supported, 1);
  assert.deepEqual(result.elaborated, []);
});

test("변화율이 다르면 퍼센트 단일 값은 뒷받침되지 않는다", () => {
  const result = crossCheck(
    [project("알파", [figure("토큰 절감", [54.2], { unit: "%" })])],
    [project("알파", [figure("읽는 토큰", [137, 6.9], { unit: "K", percent: -95 })])],
  );
  assert.equal(result.coverage.supported, 0);
  assert.equal(result.unsupported.length, 1);
});

test("같은 40%라도 지표 이름이 같은 수치를 변화율보다 먼저 짝짓는다", () => {
  const result = crossCheck(
    [
      project("알파", [
        figure("MRR 개선", [40], { unit: "%" }),
        figure("청크 점유", [40], { unit: "%" }),
      ]),
    ],
    [
      project("알파", [
        figure("MRR", [0.325, 0.455], { percent: 40 }),
        figure("청크 점유", [40], { unit: "%" }),
      ]),
    ],
  );
  assert.equal(result.coverage.supported, 2);
  assert.deepEqual(result.elaborated, []);
});
