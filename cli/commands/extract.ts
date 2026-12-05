import { readFileSync } from "node:fs";
import { parseCommandArgs, requirePositional } from "../io.ts";
import { mergeBrokenLines, createKiwiScorer } from "../../src/line-merge/index.ts";
import { classifyPdf, extractBlocks } from "../../src/pdf-ingest/index.ts";

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseCommandArgs(args);
  const path = requirePositional(parsed, 0, "usage: extract <pdf> [--raw]");
  const raw = parsed.flags.raw !== undefined;
  const bytes = new Uint8Array(readFileSync(path));
  const { verdict, guidance } = await classifyPdf(bytes);
  const extracted = await extractBlocks(bytes);
  const blocks = raw ? extracted : mergeBrokenLines(extracted, await createKiwiScorer());
  return { verdict, guidance, blocks };
};
