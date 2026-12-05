import { flagString, readJson, requirePositional } from "../io.ts";
import { attachSuppliedClaims, extractClaims } from "../../src/claim-extract/index.ts";
import type { SuppliedClaim } from "../../src/claim-extract/index.ts";
import type { Block } from "../../src/shared/document/block.ts";
import { parseWithValueFlags } from "./value-flags.ts";

const unwrap = <T>(value: T[] | Record<string, T[]>, key: string): T[] =>
  Array.isArray(value) ? value : (value[key] ?? []);

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseWithValueFlags(args, ["supplied"]);
  const blocksPath = requirePositional(parsed, 0, "usage: claims <blocks.json> [--supplied <file>]");
  const suppliedPath = flagString(parsed, "supplied");
  const blocks = unwrap(readJson<Block[] | { blocks: Block[] }>(blocksPath), "blocks");
  const extracted = extractClaims(blocks);
  if (suppliedPath === undefined) return { claims: extracted, unmatched: [] };
  const supplied = unwrap(readJson<SuppliedClaim[] | { supplied: SuppliedClaim[] }>(suppliedPath), "supplied");
  const attached = attachSuppliedClaims(blocks, supplied);
  return { claims: [...extracted, ...attached.claims], unmatched: attached.unmatched };
};
