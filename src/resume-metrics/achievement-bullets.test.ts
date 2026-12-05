import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Block } from "../shared/document/block.ts";
import { achievementBullets } from "./achievement-bullets.ts";

const block = (id: string, text: string): Block => ({ id, page: 1, text, source: "text-layer", quote: text });

const truth = JSON.parse(
  readFileSync(new URL("../../golden/pdf/g01-resume-row-pair.truth.json", import.meta.url), "utf8"),
) as { pairs: { bullets: string[] }[] };

test("g01 정답 불릿 5개는 모두 성과 불릿이다", () => {
  const blocks = truth.pairs.flatMap((pair) => pair.bullets).map((text, i) => block(`b${i}`, text));
  const report = achievementBullets(blocks);
  assert.equal(report.bulletCount, 5);
  assert.equal(report.achievementCount, 5);
  assert.equal(report.ratio, 1);
  assert.equal(report.achievementBlockIds.length, 5);
  assert.ok(report.quantifiedCount >= 5);
});

test("숫자 없는 불릿은 성과가 아니다", () => {
  const report = achievementBullets([block("a", "검색 파이프라인을 설계하고 구현했습니다.")]);
  assert.equal(report.bulletCount, 1);
  assert.equal(report.achievementCount, 0);
});

test("동작 어간 없는 줄은 불릿이 아니다", () => {
  const report = achievementBullets([block("a", "월간 활성 사용자 120만명 서비스 담당")]);
  assert.equal(report.bulletCount, 0);
  assert.equal(report.achievementCount, 0);
});

test("명사형 종결 줄은 성과 불릿으로 센다", () => {
  const report = achievementBullets([block("a", "파이프라인 설계 및 구축 지연 40% 단축")]);
  assert.equal(report.bulletCount, 1);
  assert.equal(report.achievementCount, 1);
});

test("백엔드 개발자는 불릿이 아니다", () => {
  assert.equal(achievementBullets([block("a", "백엔드 개발자 지원합니다")]).bulletCount, 0);
});

test("숫자 없는 명사형 줄은 불릿이지만 성과는 아니다", () => {
  const report = achievementBullets([block("a", "검색 파이프라인 설계 및 구축")]);
  assert.equal(report.bulletCount, 1);
  assert.equal(report.achievementCount, 0);
});

test("동작 어간 없는 소개 문장은 불릿이 아니다", () => {
  assert.equal(achievementBullets([block("a", "저는 꼼꼼하고 성실한 사람입니다 3년차")]).bulletCount, 0);
});

test("제목과 기간 줄은 불릿에서 제외한다", () => {
  const report = achievementBullets([
    block("a", "2021.03 ~ 2023.05 현재"),
    block("b", "경력"),
    block("c", "응답 시간을 1.2초에서 0.4초로 단축했습니다."),
  ]);
  assert.equal(report.bulletCount, 1);
  assert.deepEqual(report.achievementBlockIds, ["c"]);
});

test("고유어 결과 동사(높이고)가 있는 수치 줄은 성과 불릿이다", () => {
  const report = achievementBullets([block("a", "정답 문서가 1위에 나오는 비율을 53%에서 71%로 높이고")]);
  assert.equal(report.bulletCount, 1);
  assert.equal(report.achievementCount, 1);
});

test("한자어 결과 어간(진단)이 있는 수치 줄은 성과 불릿이다", () => {
  const report = achievementBullets([block("a", "응답 지연이 40% 늘어난 원인을 진단")]);
  assert.equal(report.bulletCount, 1);
  assert.equal(report.achievementCount, 1);
});

for (const text of ["백엔드 개발자 채용 3명", "평가자 위원 5명 참여 안내", "계약 확정서 2건 제출 안내"]) {
  test(`${text} 는 동작 어간으로 잡지 않는다`, () => {
    assert.equal(achievementBullets([block("a", text)]).bulletCount, 0);
  });
}

test("빈 입력은 비율 0을 돌려준다", () => {
  assert.deepEqual(achievementBullets([]), {
    bulletCount: 0,
    achievementCount: 0,
    ratio: 0,
    quantifiedCount: 0,
    achievementBlockIds: [],
  });
});
