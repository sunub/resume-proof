import { aggregateJudgeScores, normalizeFloat } from "./aggregate.ts";

export type LoopConfig = {
  threshold: number;
  maxIterations: number;
  stagnationDelta: number;
  uncertainDeviation: number;
  requiredMaterials?: () => string[];
};

export type JudgeFn = (iteration: number) => Promise<number[]>;

export type ReviseFn = (iteration: number, missing: string[]) => Promise<void>;

export type LoopStatus = "passed" | "stagnated" | "max-iterations";

export type LoopResult = {
  status: LoopStatus;
  iterations: number;
  finalMedian: number;
  missingMaterials: string[];
  uncertain: boolean;
};

const readMissingMaterials = (config: LoopConfig): string[] =>
  config.requiredMaterials ? [...config.requiredMaterials()] : [];

export const runLoop = async (
  config: LoopConfig,
  judge: JudgeFn,
  revise: ReviseFn,
): Promise<LoopResult> => {
  if (!Number.isInteger(config.maxIterations) || config.maxIterations < 1) {
    throw new Error("maxIterations must be a positive integer");
  }

  let previousMedian: number | undefined;

  for (let iteration = 1; iteration <= config.maxIterations; iteration += 1) {
    const samples = await judge(iteration);
    const { median, uncertain } = aggregateJudgeScores(samples, {
      uncertainDeviation: config.uncertainDeviation,
    });

    if (median >= config.threshold && !uncertain) {
      return {
        status: "passed",
        iterations: iteration,
        finalMedian: median,
        missingMaterials: [],
        uncertain: false,
      };
    }

    if (
      previousMedian !== undefined &&
      normalizeFloat(median - previousMedian) <= config.stagnationDelta
    ) {
      return {
        status: "stagnated",
        iterations: iteration,
        finalMedian: median,
        missingMaterials: readMissingMaterials(config),
        uncertain,
      };
    }

    if (iteration === config.maxIterations) {
      return {
        status: "max-iterations",
        iterations: iteration,
        finalMedian: median,
        missingMaterials: readMissingMaterials(config),
        uncertain,
      };
    }

    previousMedian = median;
    await revise(iteration, readMissingMaterials(config));
  }

  throw new Error("loop exited unexpectedly");
};
