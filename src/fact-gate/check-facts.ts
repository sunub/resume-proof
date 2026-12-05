import type { Claim, ClaimKind } from "../shared/claim/claim.ts";
import { claimsEquivalent } from "../shared/claim/equivalence.ts";
import type { Verdict, Violation } from "../shared/verdict/verdict.ts";

const CHECKED_KINDS: ClaimKind[] = ["number", "period", "company"];

export const checkFacts = (claims: Claim[], canonical: Claim[], aliases: string[][] = []): Verdict => {
  const violations: Violation[] = claims
    .filter((claim) => CHECKED_KINDS.includes(claim.kind))
    .filter((claim) => !canonical.some((fact) => claimsEquivalent(claim, fact, aliases)))
    .map((claim) => ({ rule: "claim-unsupported", claim }));
  return { gate: "fact", passed: violations.length === 0, violations };
};
