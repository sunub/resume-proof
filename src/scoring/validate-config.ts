import { assertValidAnchors } from "./score-item.ts";
import type { ScoringConfig } from "./types.ts";

const WEIGHT_SUM_TOLERANCE = 1e-9;

export const validateConfig = (config: ScoringConfig): void => {
  if (config.gates.fact.enabled === false) throw new Error("fact gate must not be disabled");
  if (config.gates.consistency.enabled === false) {
    throw new Error("consistency gate must not be disabled");
  }
  if (!(config.threshold >= 0 && config.threshold <= 5)) {
    throw new Error(`threshold must be within [0, 5], got ${config.threshold}`);
  }
  const entries = Object.entries(config.items);
  for (const [name, item] of entries) {
    if (!(item.weight > 0)) throw new Error(`weight of "${name}" must be > 0, got ${item.weight}`);
    assertValidAnchors(item.anchors, `item "${name}"`);
  }
  const sum = entries.reduce((acc, [, item]) => acc + item.weight, 0);
  if (Math.abs(sum - 1) > WEIGHT_SUM_TOLERANCE) {
    throw new Error(`weights must sum to 1, got ${sum}`);
  }
};
