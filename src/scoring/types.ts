export type Anchors = { excellent: number; pass: number; poor: number };

import type { EvidenceGrade } from "../shared/evidence/evidence-grade.ts";

export type ItemConfig = {
  weight: number;
  anchors: Anchors;
  evidenceGrade: EvidenceGrade;
};

export type ScoringConfig = {
  threshold: number;
  gates: {
    fact: { enabled: boolean };
    consistency: { enabled: boolean };
  };
  items: Record<string, ItemConfig>;
};

export type AggregateResult = {
  total: number;
  passed: boolean;
  thresholdChanged: boolean;
};
