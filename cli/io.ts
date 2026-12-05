import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

export type ParsedArgs = {
  positional: string[];
  flags: Record<string, string | boolean | undefined>;
};

export const parseCommandArgs = (args: string[]): ParsedArgs => {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, strict: false });
  return { positional: positionals, flags: values };
};

export const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

export const requirePositional = (parsed: ParsedArgs, index: number, usage: string): string => {
  const value = parsed.positional[index];
  if (value === undefined) throw new UsageError(usage);
  return value;
};

export const flagString = (parsed: ParsedArgs, name: string): string | undefined => {
  const value = parsed.flags[name];
  return typeof value === "string" ? value : undefined;
};

export const flagNumber = (parsed: ParsedArgs, name: string): number | undefined => {
  const value = flagString(parsed, name);
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new UsageError(`--${name} must be a number, got ${value}`);
  return number;
};

export class UsageError extends Error {}
