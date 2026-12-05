import { type MeasureOptions, measureSite } from "../../src/web-metrics/index.ts";
import { flagNumber, requirePositional } from "../io.ts";
import { parseWithValueFlags } from "./value-flags.ts";

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseWithValueFlags(args, ["runs", "timeout-ms"]);
  const url = requirePositional(parsed, 0, "usage: metrics-web <url> [--runs <n>] [--timeout-ms <n>]");
  const runs = flagNumber(parsed, "runs");
  const timeoutMs = flagNumber(parsed, "timeout-ms");
  const options: MeasureOptions = {
    ...(runs === undefined ? {} : { runs }),
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  };
  return measureSite(url, options);
};
