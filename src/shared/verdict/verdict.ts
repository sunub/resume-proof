import type { Claim } from "../claim/claim.ts";

export type GateName = "fact" | "consistency";

export type ViolationRule =
  | "claim-unsupported"
  | "number-mismatch"
  | "period-mismatch"
  | "company-mismatch"
  | "role-verb-stronger";

export type Violation = {
  rule: ViolationRule;
  claim: Claim;
};

export type Verdict = {
  gate: GateName;
  passed: boolean;
  violations: Violation[];
};
