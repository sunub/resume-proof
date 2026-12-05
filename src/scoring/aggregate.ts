import type { AggregateResult, ScoringConfig } from "./types.ts";

export const DEFAULT_THRESHOLD = 4.0;

export const aggregate = (
  itemScores: Record<string, number>,
  config: ScoringConfig,
): AggregateResult => {
  let total = 0;
  for (const [name, item] of Object.entries(config.items)) {
    const score = itemScores[name];
    if (score === undefined) throw new Error(`missing score for item "${name}"`);
    total += score * item.weight;
  }
  return {
    total,
    passed: total >= config.threshold,
    thresholdChanged: config.threshold !== DEFAULT_THRESHOLD,
  };
};
