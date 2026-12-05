import type { EvidenceGrade } from "../shared/evidence/evidence-grade.ts";
import type { Verdict } from "../shared/verdict/verdict.ts";

export type ReportItem = {
  id: string;
  score: number;
  weight: number;
  evidenceGrade: EvidenceGrade;
};

export type ReportInput = {
  threshold: number;
  defaultThreshold: number;
  total: number;
  passed: boolean;
  items: ReportItem[];
  gates: Verdict[];
  excluded?: { id: string; originalWeight: number }[];
};
