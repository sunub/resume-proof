import { checkFacts } from "../../src/fact-gate/check-facts.ts";
import { readClaimPairInput } from "./check-facts-input.ts";

export const run = async (args: string[]): Promise<unknown> => {
  const { first, second, aliases } = readClaimPairInput(
    args,
    "usage: check-facts <claims.json> <canonical-claims.json> [--aliases <file>]",
  );
  return checkFacts(first, second, aliases);
};
