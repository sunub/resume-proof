import { flagString, readJson, requirePositional } from "../io.ts";
import type { Claim } from "../../src/shared/claim/claim.ts";
import { parseWithValueFlags } from "./value-flags.ts";

type ClaimsFile = Claim[] | { claims: Claim[] };

export type ClaimPairInput = { first: Claim[]; second: Claim[]; aliases: string[][] };

const unwrapClaims = (value: ClaimsFile): Claim[] => (Array.isArray(value) ? value : value.claims);

export const readClaimPairInput = (args: string[], usage: string): ClaimPairInput => {
  const parsed = parseWithValueFlags(args, ["aliases"]);
  const first = unwrapClaims(readJson<ClaimsFile>(requirePositional(parsed, 0, usage)));
  const second = unwrapClaims(readJson<ClaimsFile>(requirePositional(parsed, 1, usage)));
  const aliasesPath = flagString(parsed, "aliases");
  const aliases = aliasesPath === undefined ? [] : readJson<string[][]>(aliasesPath);
  return { first, second, aliases };
};
