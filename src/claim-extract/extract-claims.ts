import type { Block } from "../shared/document/block.ts";
import type { Claim, ClaimKind } from "../shared/claim/claim.ts";
import { findNumbers, findPeriods } from "../shared/claim/find-values.ts";
import { normalizeValue } from "../shared/claim/normalize.ts";
import { ROLE_VERB_STEMS } from "../shared/claim/role-verb.ts";

const VERB_ENDINGS = "하여|하며|하고|하|했|해|한|함|할|됨|되";
const ROLE_VERB_PATTERN = new RegExp(`(${ROLE_VERB_STEMS.join("|")})(?=${VERB_ENDINGS})`, "g");

const findRoleVerbs = (text: string): string[] => [...text.matchAll(ROLE_VERB_PATTERN)].map((match) => match[1] ?? "");

const toClaims = (kind: ClaimKind, values: string[], blockId: string): Claim[] =>
  values.map((value) => ({ kind, value, normalized: normalizeValue(kind, value), blockId }));

export const extractClaims = (blocks: Block[]): Claim[] =>
  blocks.flatMap((block) => [
    ...toClaims("period", findPeriods(block.text), block.id),
    ...toClaims("number", findNumbers(block.text), block.id),
    ...toClaims("role-verb", findRoleVerbs(block.text), block.id),
  ]);
