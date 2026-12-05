import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateJudgeScores, runLoop } from "./index.ts";

test("aggregateJudgeScores computes median and deviation for odd sample counts without mutating input", () => {
  const samples = [4.5, 2.0, 4.1];
  const result = aggregateJudgeScores(samples, { uncertainDeviation: 3.0 });

  assert.deepEqual(samples, [4.5, 2.0, 4.1]);
  assert.deepEqual(result, {
    median: 4.1,
    deviation: 2.5,
    uncertain: false,
  });
});

test("aggregateJudgeScores computes median as average of middle two values for even sample counts", () => {
  const result = aggregateJudgeScores([4.4, 3.6, 4.0, 4.2], {
    uncertainDeviation: 1.0,
  });

  assert.deepEqual(result, {
    median: 4.1,
    deviation: 0.8,
    uncertain: false,
  });
});

test("aggregateJudgeScores handles a single sample", () => {
  const result = aggregateJudgeScores([4.2], { uncertainDeviation: 0 });

  assert.deepEqual(result, {
    median: 4.2,
    deviation: 0,
    uncertain: false,
  });
});

test("aggregateJudgeScores marks uncertain only when deviation strictly exceeds uncertainDeviation", () => {
  const atBoundary = aggregateJudgeScores([3.2, 3.5, 3.9], {
    uncertainDeviation: 0.7,
  });
  assert.deepEqual(atBoundary, {
    median: 3.5,
    deviation: 0.7,
    uncertain: false,
  });

  const aboveBoundary = aggregateJudgeScores([3.2, 3.5, 4.0], {
    uncertainDeviation: 0.7,
  });
  assert.deepEqual(aboveBoundary, {
    median: 3.5,
    deviation: 0.8,
    uncertain: true,
  });
});

test("aggregateJudgeScores throws on empty or non-finite samples", () => {
  assert.throws(() => aggregateJudgeScores([], { uncertainDeviation: 1.0 }));
  assert.throws(() => aggregateJudgeScores([Number.NaN], { uncertainDeviation: 1.0 }));
  assert.throws(() =>
    aggregateJudgeScores([1.0, Number.POSITIVE_INFINITY], { uncertainDeviation: 1.0 }),
  );
});

test("runLoop stops immediately with passed on iteration 1 without calling revise", async () => {
  let reviseCalls = 0;
  let requiredCalls = 0;

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 3,
      stagnationDelta: 0.1,
      uncertainDeviation: 0.5,
      requiredMaterials: () => {
        requiredCalls += 1;
        return ["성과 지표"];
      },
    },
    async (iteration) => {
      assert.equal(iteration, 1);
      return [3.9, 4.0, 4.2];
    },
    async () => {
      reviseCalls += 1;
    },
  );

  assert.deepEqual(result, {
    status: "passed",
    iterations: 1,
    finalMedian: 4.0,
    missingMaterials: [],
    uncertain: false,
  });
  assert.equal(reviseCalls, 0);
  assert.equal(requiredCalls, 0);
});

test("runLoop revises across multiple iterations and passes when threshold is met", async () => {
  const revised: Array<{ iteration: number; missing: string[] }> = [];
  const rounds = [
    [2.4, 2.5, 2.6],
    [3.2, 3.3, 3.4],
    [4.0, 4.1, 4.2],
  ];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 4,
      stagnationDelta: 0.1,
      uncertainDeviation: 0.5,
      requiredMaterials: () => ["정량 지표"],
    },
    async (iteration) => rounds[iteration - 1],
    async (iteration, missing) => {
      revised.push({ iteration, missing });
    },
  );

  assert.deepEqual(result, {
    status: "passed",
    iterations: 3,
    finalMedian: 4.1,
    missingMaterials: [],
    uncertain: false,
  });
  assert.deepEqual(revised, [
    { iteration: 1, missing: ["정량 지표"] },
    { iteration: 2, missing: ["정량 지표"] },
  ]);
});

test("runLoop does not pass on uncertain high median and stops with stagnated if median drops", async () => {
  const revised: Array<{ iteration: number; missing: string[] }> = [];
  const rounds = [
    [2.0, 4.5, 5.0],
    [3.5, 3.6, 3.7],
    [4.1, 4.2, 4.3],
  ];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 4,
      stagnationDelta: 0.1,
      uncertainDeviation: 1.0,
      requiredMaterials: () => ["정량 지표"],
    },
    async (iteration) => rounds[iteration - 1],
    async (iteration, missing) => {
      revised.push({ iteration, missing });
    },
  );

  assert.deepEqual(result, {
    status: "stagnated",
    iterations: 2,
    finalMedian: 3.6,
    missingMaterials: ["정량 지표"],
    uncertain: false,
  });
  assert.deepEqual(revised, [{ iteration: 1, missing: ["정량 지표"] }]);
});

test("runLoop passes on iteration 2 after an uncertain high-median iteration 1", async () => {
  const revised: Array<{ iteration: number; missing: string[] }> = [];
  const rounds = [
    [2.0, 4.5, 5.0],
    [4.1, 4.2, 4.3],
  ];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 3,
      stagnationDelta: 0.1,
      uncertainDeviation: 1.0,
      requiredMaterials: () => ["근거 자료"],
    },
    async (iteration) => rounds[iteration - 1],
    async (iteration, missing) => {
      revised.push({ iteration, missing });
    },
  );

  assert.deepEqual(result, {
    status: "passed",
    iterations: 2,
    finalMedian: 4.2,
    missingMaterials: [],
    uncertain: false,
  });
  assert.deepEqual(revised, [{ iteration: 1, missing: ["근거 자료"] }]);
});

test("runLoop stops with stagnated when improvement equals or falls below stagnationDelta", async () => {
  const rounds = [
    [3.8, 3.9, 4.0],
    [4.0, 4.1, 4.2],
  ];

  const result = await runLoop(
    {
      threshold: 4.5,
      maxIterations: 5,
      stagnationDelta: 0.2,
      uncertainDeviation: 0.5,
    },
    async (iteration) => rounds[iteration - 1],
    async () => {},
  );

  assert.deepEqual(result, {
    status: "stagnated",
    iterations: 2,
    finalMedian: 4.1,
    missingMaterials: [],
    uncertain: false,
  });
});

test("runLoop stops with max-iterations and returns missingMaterials without revising on the final iteration", async () => {
  const judgedIterations: number[] = [];
  const revisedIterations: number[] = [];
  const rounds = [
    [2.4, 2.5, 2.6],
    [2.9, 3.0, 3.1],
    [3.4, 3.5, 3.6],
  ];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 3,
      stagnationDelta: 0.1,
      uncertainDeviation: 0.5,
      requiredMaterials: () => ["운영 지표", "설계 문서"],
    },
    async (iteration) => {
      judgedIterations.push(iteration);
      return rounds[iteration - 1];
    },
    async (iteration) => {
      revisedIterations.push(iteration);
    },
  );

  assert.deepEqual(result, {
    status: "max-iterations",
    iterations: 3,
    finalMedian: 3.5,
    missingMaterials: ["운영 지표", "설계 문서"],
    uncertain: false,
  });
  assert.deepEqual(judgedIterations, [1, 2, 3]);
  assert.deepEqual(revisedIterations, [1, 2]);
});

test("runLoop returns empty missingMaterials when requiredMaterials is omitted", async () => {
  const revisedMissing: string[][] = [];

  const result = await runLoop(
    {
      threshold: 4.0,
      maxIterations: 2,
      stagnationDelta: 0.1,
      uncertainDeviation: 0.5,
    },
    async (iteration) => (iteration === 1 ? [2.0, 2.0, 2.0] : [3.0, 3.0, 3.0]),
    async (_iteration, missing) => {
      revisedMissing.push(missing);
    },
  );

  assert.deepEqual(result, {
    status: "max-iterations",
    iterations: 2,
    finalMedian: 3.0,
    missingMaterials: [],
    uncertain: false,
  });
  assert.deepEqual(revisedMissing, [[]]);
});

test("runLoop throws when maxIterations is not a positive integer", async () => {
  await assert.rejects(() =>
    runLoop(
      {
        threshold: 4.0,
        maxIterations: 0,
        stagnationDelta: 0.1,
        uncertainDeviation: 0.5,
      },
      async () => [4.0],
      async () => {},
    ),
  );
});

test("runLoop reports uncertain true when it stagnates on an uncertain final iteration", async () => {
  const rounds = [
    [2.0, 2.5, 3.0],
    [1.0, 2.6, 4.0],
  ];

  const result = await runLoop(
    { threshold: 4.5, maxIterations: 5, stagnationDelta: 0.2, uncertainDeviation: 1.0 },
    async (iteration) => rounds[iteration - 1],
    async () => {},
  );

  assert.deepEqual(result, {
    status: "stagnated",
    iterations: 2,
    finalMedian: 2.6,
    missingMaterials: [],
    uncertain: true,
  });
});

test("runLoop reports uncertain false when it stagnates on a certain final iteration", async () => {
  const rounds = [
    [2.4, 2.5, 2.6],
    [2.5, 2.6, 2.7],
  ];

  const result = await runLoop(
    { threshold: 4.5, maxIterations: 5, stagnationDelta: 0.2, uncertainDeviation: 1.0 },
    async (iteration) => rounds[iteration - 1],
    async () => {},
  );

  assert.equal(result.status, "stagnated");
  assert.equal(result.uncertain, false);
});

test("runLoop reports uncertain true when it reaches max-iterations on an uncertain final iteration", async () => {
  const rounds = [
    [2.4, 2.5, 2.6],
    [1.0, 3.0, 5.0],
  ];

  const result = await runLoop(
    { threshold: 4.5, maxIterations: 2, stagnationDelta: 0.1, uncertainDeviation: 1.0 },
    async (iteration) => rounds[iteration - 1],
    async () => {},
  );

  assert.deepEqual(result, {
    status: "max-iterations",
    iterations: 2,
    finalMedian: 3.0,
    missingMaterials: [],
    uncertain: true,
  });
});

test("runLoop reports uncertain false when it passes", async () => {
  const result = await runLoop(
    { threshold: 4.0, maxIterations: 2, stagnationDelta: 0.1, uncertainDeviation: 1.0 },
    async () => [4.1, 4.2, 4.3],
    async () => {},
  );

  assert.equal(result.status, "passed");
  assert.equal(result.uncertain, false);
});
