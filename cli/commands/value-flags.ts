import { type ParsedArgs, parseCommandArgs } from "../io.ts";

const joinFlagValues = (args: string[], valueFlags: readonly string[]): string[] =>
  args.flatMap((arg, index) => {
    const previous = args[index - 1];
    if (previous !== undefined && valueFlags.includes(previous.replace(/^--/, "")) && previous.startsWith("--")) {
      return [];
    }
    const name = arg.replace(/^--/, "");
    const value = args[index + 1];
    if (arg.startsWith("--") && valueFlags.includes(name) && value !== undefined) {
      return [`${arg}=${value}`];
    }
    return [arg];
  });

export const parseWithValueFlags = (args: string[], valueFlags: readonly string[]): ParsedArgs =>
  parseCommandArgs(joinFlagValues(args, valueFlags));
