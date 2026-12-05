import type { Claim } from "../shared/claim/claim.ts";
import { claimsEquivalent } from "../shared/claim/equivalence.ts";
import type { Violation, ViolationRule } from "../shared/verdict/verdict.ts";
import { roleVerbStrength } from "../shared/claim/role-verb.ts";
import type { ConsistencyResult, ConsistencyWarning } from "./types.ts";

const MISMATCH_RULE: Partial<Record<Claim["kind"], ViolationRule>> = {
  number: "number-mismatch",
  period: "period-mismatch",
  company: "company-mismatch",
};

export const checkConsistency = (
  resume: Claim[],
  portfolio: Claim[],
  aliases: string[][] = [],
): ConsistencyResult => {
  const violations: Violation[] = [];
  const warnings: ConsistencyWarning[] = [];

  const resumeStrengths = resume
    .filter((claim) => claim.kind === "role-verb")
    .map((claim) => roleVerbStrength(claim.value))
    .filter((strength): strength is number => strength !== undefined);
  const maxResume = resumeStrengths.length > 0 ? Math.max(...resumeStrengths) : undefined;

  for (const claim of portfolio) {
    const mismatchRule = MISMATCH_RULE[claim.kind];
    if (mismatchRule) {
      if (!resume.some((r) => claimsEquivalent(r, claim, aliases))) {
        violations.push({ rule: mismatchRule, claim });
      }
      continue;
    }
    if (claim.kind === "role-verb" && maxResume !== undefined) {
      const strength = roleVerbStrength(claim.value);
      if (strength === undefined) continue;
      if (strength > maxResume) violations.push({ rule: "role-verb-stronger", claim });
      else if (strength < maxResume) warnings.push({ rule: "role-verb-weaker", claim });
    }
  }

  return {
    verdict: { gate: "consistency", passed: violations.length === 0, violations },
    warnings,
  };
};
