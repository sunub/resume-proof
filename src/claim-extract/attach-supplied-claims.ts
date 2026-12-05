import type { Block } from "../shared/document/block.ts";
import type { Claim, ClaimKind } from "../shared/claim/claim.ts";
import { normalizeValue } from "../shared/claim/normalize.ts";

export type SuppliedClaim = { kind: ClaimKind; value: string };

const squash = (text: string): string => text.normalize("NFC").replace(/\s+/g, "").toLowerCase();

export const attachSuppliedClaims = (
  blocks: Block[],
  supplied: SuppliedClaim[],
): { claims: Claim[]; unmatched: SuppliedClaim[] } => {
  const squashed = blocks.map((block) => ({ id: block.id, text: squash(block.text) }));
  const claims: Claim[] = [];
  const unmatched: SuppliedClaim[] = [];
  for (const item of supplied) {
    const needle = squash(item.value);
    const block = squashed.find((candidate) => candidate.text.includes(needle));
    if (block) {
      claims.push({ kind: item.kind, value: item.value, normalized: normalizeValue(item.kind, item.value), blockId: block.id });
    } else {
      unmatched.push(item);
    }
  }
  return { claims, unmatched };
};
