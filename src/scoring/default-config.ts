import type { ScoringConfig } from "./types.ts";

export const DEFAULT_CONFIG: ScoringConfig = {
  threshold: 4.0,
  gates: { fact: { enabled: true }, consistency: { enabled: true } },
  items: {
    "lcp-seconds": {
      weight: 0.5,
      anchors: { excellent: 1.2, pass: 2.5, poor: 4.0 },
      evidenceGrade: "primary",
    },
    "quantified-metrics": {
      weight: 0.5,
      anchors: { excellent: 8, pass: 5, poor: 2 },
      evidenceGrade: "design-proposal",
    },
  },
};
