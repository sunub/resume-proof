import { aggregateJudgeScores, runLoop } from "../../src/judge-loop/index.ts";
import type { LoopConfig } from "../../src/judge-loop/index.ts";
import { flagNumber, flagString, readJson, requirePositional } from "../io.ts";
import { parseWithValueFlags } from "./value-flags.ts";

const DEFAULTS = { threshold: 4, maxIterations: 5, stagnationDelta: 0.1, uncertainDeviation: 0.7 };
const VALUE_FLAGS = ["threshold", "max-iterations", "stagnation-delta", "uncertain-deviation", "materials"];

class HistoryExhausted extends Error {}

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseWithValueFlags(args, VALUE_FLAGS);
  const history = readJson<number[][]>(
    requirePositional(
      parsed,
      0,
      "usage: judge <history.json> [--threshold <n>] [--max-iterations <n>] [--stagnation-delta <n>] [--uncertain-deviation <n>] [--materials <file>]",
    ),
  );
  const materialsPath = flagString(parsed, "materials");
  const materials = materialsPath === undefined ? undefined : readJson<string[]>(materialsPath);
  const config: LoopConfig = {
    threshold: flagNumber(parsed, "threshold") ?? DEFAULTS.threshold,
    maxIterations: flagNumber(parsed, "max-iterations") ?? DEFAULTS.maxIterations,
    stagnationDelta: flagNumber(parsed, "stagnation-delta") ?? DEFAULTS.stagnationDelta,
    uncertainDeviation: flagNumber(parsed, "uncertain-deviation") ?? DEFAULTS.uncertainDeviation,
    ...(materials === undefined ? {} : { requiredMaterials: () => materials }),
  };

  const judge = async (iteration: number): Promise<number[]> => {
    const samples = history[iteration - 1];
    if (samples === undefined) throw new HistoryExhausted();
    return samples;
  };

  try {
    return await runLoop(config, judge, async () => {});
  } catch (error) {
    if (!(error instanceof HistoryExhausted)) throw error;
    const last = history[history.length - 1];
    const lastMedian =
      last === undefined
        ? null
        : aggregateJudgeScores(last, { uncertainDeviation: config.uncertainDeviation }).median;
    return { status: "continue", nextIteration: history.length + 1, lastMedian };
  }
};
