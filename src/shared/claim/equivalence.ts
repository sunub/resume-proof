import type { Claim } from "./claim.ts";
import { normalizeValue } from "./normalize.ts";

const sameAliasGroup = (a: string, b: string, aliases: string[][]): boolean =>
  aliases.some((group) => {
    const normalized = group.map((name) => normalizeValue("company", name));
    return normalized.includes(a) && normalized.includes(b);
  });

export const claimsEquivalent = (a: Claim, b: Claim, aliases: string[][] = []): boolean => {
  if (a.kind !== b.kind) return false;
  const left = normalizeValue(a.kind, a.value);
  const right = normalizeValue(b.kind, b.value);
  if (left === right) return true;
  return a.kind === "company" && sameAliasGroup(left, right, aliases);
};
