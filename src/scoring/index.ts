export { aggregate, DEFAULT_THRESHOLD } from "./aggregate.ts";
export { countQuantified } from "./count-quantified.ts";
export { DEFAULT_CONFIG } from "./default-config.ts";
export { type ExcludedItem, excludeItems } from "./exclude-items.ts";
export { isValidAnchors, scoreItem } from "./score-item.ts";
export { validateConfig } from "./validate-config.ts";
export type { EvidenceGrade } from "../shared/evidence/evidence-grade.ts";
export type {
  AggregateResult,
  Anchors,
  ItemConfig,
  ScoringConfig,
} from "./types.ts";
