import type { Claim } from "../shared/claim/claim.ts";

export const countQuantified = (claims: Claim[]): number =>
  claims.filter((claim) => claim.kind === "number").length;
