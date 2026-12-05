import { checkConsistency } from "../../src/consistency/index.ts";
import { readClaimPairInput } from "./check-facts-input.ts";

export const run = async (args: string[]): Promise<unknown> => {
  const { first, second, aliases } = readClaimPairInput(
    args,
    "usage: check-consistency <resume-claims.json> <portfolio-claims.json> [--aliases <file>]",
  );
  return checkConsistency(first, second, aliases);
};
