import { aggregate, DEFAULT_THRESHOLD, scoreItem, validateConfig } from "../../src/scoring/index.ts";
import type { ScoringConfig } from "../../src/scoring/index.ts";
import { renderReport } from "../../src/report/index.ts";
import type { Verdict } from "../../src/shared/verdict/verdict.ts";
import { flagNumber, flagString, readJson, requirePositional, UsageError } from "../io.ts";
import { parseWithValueFlags } from "./value-flags.ts";

const DEFAULT_REQUIRED_GATES = "fact,consistency";
const USAGE =
  "usage: score <rubric.json> <values.json> --gates <file> [--require-gates <list>] [--threshold <n>]";

const scoreValues = (config: ScoringConfig, values: Record<string, unknown>): Record<string, number> => {
  for (const name of Object.keys(values)) {
    if (!(name in config.items)) throw new Error(`unknown item "${name}" in values`);
  }
  const itemScores: Record<string, number> = {};
  for (const [name, item] of Object.entries(config.items)) {
    const value = values[name];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`missing or non-numeric value for item "${name}"`);
    }
    itemScores[name] = scoreItem(value, item.anchors);
  }
  return itemScores;
};

const assertRequiredGates = (gates: Verdict[], required: string): void => {
  for (const name of required.split(",").map((gate) => gate.trim()).filter((gate) => gate !== "")) {
    if (!gates.some((gate) => gate.gate === name)) throw new Error(`required gate "${name}" is missing from gates file`);
  }
};

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseWithValueFlags(args, ["gates", "require-gates", "threshold"]);
  const rubricPath = requirePositional(parsed, 0, USAGE);
  const valuesPath = requirePositional(parsed, 1, USAGE);
  const gatesPath = flagString(parsed, "gates");
  if (gatesPath === undefined) throw new UsageError(`--gates is required\n${USAGE}`);
  const threshold = flagNumber(parsed, "threshold");

  const baseConfig = readJson<ScoringConfig>(rubricPath);
  const config: ScoringConfig = threshold === undefined ? baseConfig : { ...baseConfig, threshold };
  validateConfig(config);

  const gates = readJson<Verdict[]>(gatesPath);
  assertRequiredGates(gates, flagString(parsed, "require-gates") ?? DEFAULT_REQUIRED_GATES);

  const itemScores = scoreValues(config, readJson<Record<string, unknown>>(valuesPath));
  const { total, passed, thresholdChanged } = aggregate(itemScores, config);
  const gatesPassed = gates.every((gate) => gate.passed);
  const report = renderReport({
    threshold: config.threshold,
    defaultThreshold: DEFAULT_THRESHOLD,
    total,
    passed,
    items: Object.entries(config.items).map(([id, item]) => ({
      id,
      score: itemScores[id],
      weight: item.weight,
      evidenceGrade: item.evidenceGrade,
    })),
    gates,
  });
  return { itemScores, total, passed, thresholdChanged, gatesPassed, finalPassed: passed && gatesPassed, report };
};
