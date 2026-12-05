import { readFileSync } from "node:fs";
import {
  checkCanonical,
  fingerprint,
  loadConfirmedFingerprint,
  proposeChange,
  saveConfirmedFingerprint,
} from "../../src/canonical-guard/index.ts";
import { parseCommandArgs, requirePositional, UsageError } from "../io.ts";

const readText = (path: string): string => readFileSync(path, "utf8");

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseCommandArgs(args);
  const subcommand = requirePositional(parsed, 0, "usage: canonical <check|propose|confirm> ...");
  const first = (usage: string): string => requirePositional(parsed, 1, usage);
  const second = (usage: string): string => requirePositional(parsed, 2, usage);

  if (subcommand === "check") {
    const usage = "usage: canonical check <cv.md> <fingerprint-file>";
    const text = readText(first(usage));
    return checkCanonical(text, loadConfirmedFingerprint(second(usage)));
  }
  if (subcommand === "propose") {
    const usage = "usage: canonical propose <cv.md> <proposed.md>";
    return proposeChange(readText(first(usage)), readText(second(usage)));
  }
  if (subcommand === "confirm") {
    const usage = "usage: canonical confirm <cv.md> <fingerprint-file> --yes";
    const cvPath = first(usage);
    const fingerprintPath = second(usage);
    if (parsed.flags.yes === undefined) throw new UsageError(usage);
    const value = fingerprint(readText(cvPath));
    saveConfirmedFingerprint(fingerprintPath, value);
    return { status: "confirmed", fingerprint: value };
  }
  throw new UsageError("usage: canonical <check|propose|confirm> ...");
};
