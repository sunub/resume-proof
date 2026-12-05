import type { Claim } from "../shared/claim/claim.ts";
import type { Verdict } from "../shared/verdict/verdict.ts";

export type ConsistencyWarning = { rule: "role-verb-weaker"; claim: Claim };

export type ConsistencyResult = { verdict: Verdict; warnings: ConsistencyWarning[] };
