export type Anchors = { excellent: number; pass: number; poor: number };

export type EvidenceGrade = "primary" | "study" | "design-proposal";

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
