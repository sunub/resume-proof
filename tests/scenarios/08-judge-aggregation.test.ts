import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateJudgeScores, runLoop } from "../../src/judge-loop/index.ts";

test("심사자 점수는 중앙값으로 집계된다", () => {
  const odd = aggregateJudgeScores([2.0, 4.1, 4.3], { uncertainDeviation: 3.0 });
  assert.equal(odd.median, 4.1);
  assert.equal(odd.deviation, 2.3);
  assert.equal(odd.uncertain, false);

  const even = aggregateJudgeScores([2.0, 3.8, 4.2, 5.0], { uncertainDeviation: 3.0 });
  assert.equal(even.median, 4.0);
  assert.equal(even.deviation, 3.0);
  assert.equal(even.uncertain, false);
});

test("편차가 크면 불확실로 판정되고 합격에 포함되지 않는다", async () => {
  const aggregated = aggregateJudgeScores([2.0, 4.4, 4.8], { uncertainDeviation: 1.0 });
  assert.equal(aggregated.median, 4.4);
  assert.equal(aggregated.deviation, 2.8);
  assert.equal(aggregated.uncertain, true);

  const revisedIterations: number[] = [];
  const rounds = [
    [2.0, 4.4, 4.8],
    [4.1, 4.2, 4.3],
  ];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 3,
      stagnationDelta: 0.1,
      uncertainDeviation: 1.0,
    },
    async (iteration) => rounds[iteration - 1],
    async (iteration) => {
      revisedIterations.push(iteration);
    },
  );

  assert.equal(result.status, "passed");
  assert.equal(result.iterations, 2);
  assert.equal(result.finalMedian, 4.2);
  assert.deepEqual(revisedIterations, [1]);
});

test("점수가 정체되면 반복을 중단한다", async () => {
  const revisedIterations: number[] = [];
  const rounds = [
    [3.0, 3.1, 3.2],
    [3.1, 3.15, 3.2],
    [4.5, 4.6, 4.7],
  ];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 5,
      stagnationDelta: 0.1,
      uncertainDeviation: 0.5,
      requiredMaterials: () => ["정량 성과 근거"],
    },
    async (iteration) => rounds[iteration - 1],
    async (iteration) => {
      revisedIterations.push(iteration);
    },
  );

  assert.equal(result.status, "stagnated");
  assert.equal(result.iterations, 2);
  assert.equal(result.finalMedian, 3.15);
  assert.deepEqual(result.missingMaterials, ["정량 성과 근거"]);
  assert.deepEqual(revisedIterations, [1]);
});

test("최대 반복에 도달하면 부족한 자료 목록을 사용자에게 반환한다", async () => {
  const revisedCalls: Array<{ iteration: number; missing: string[] }> = [];
  const rounds = [
    [2.4, 2.5, 2.6],
    [2.9, 3.0, 3.1],
    [3.4, 3.5, 3.6],
  ];
  const materials = ["성과 지표", "아키텍처 도식"];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 3,
      stagnationDelta: 0.1,
      uncertainDeviation: 0.5,
      requiredMaterials: () => materials,
    },
    async (iteration) => rounds[iteration - 1],
    async (iteration, missing) => {
      revisedCalls.push({ iteration, missing });
    },
  );

  assert.equal(result.status, "max-iterations");
  assert.equal(result.iterations, 3);
  assert.equal(result.finalMedian, 3.5);
  assert.deepEqual(result.missingMaterials, materials);
  assert.deepEqual(revisedCalls, [
    { iteration: 1, missing: materials },
    { iteration: 2, missing: materials },
  ]);
});
