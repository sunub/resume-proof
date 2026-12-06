import { UsageError } from "./io.ts";

const COMMANDS = [
  "extract",
  "claims",
  "check-facts",
  "check-consistency",
  "cross-check",
  "metrics-resume",
  "metrics-web",
  "score",
  "canonical",
  "judge",
] as const;

type CommandName = (typeof COMMANDS)[number];

type CommandModule = { run: (args: string[]) => Promise<unknown> };

const isCommand = (name: string | undefined): name is CommandName =>
  COMMANDS.includes(name as CommandName);

const main = async (argv: string[]): Promise<number> => {
  const [name, ...args] = argv;
  if (!isCommand(name)) {
    console.error(`usage: node cli/main.ts <${COMMANDS.join("|")}> [args]`);
    return 2;
  }
  try {
    const module = (await import(`./commands/${name}.ts`)) as CommandModule;
    console.log(JSON.stringify(await module.run(args), null, 2));
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return error instanceof UsageError ? 2 : 1;
  }
};

process.exitCode = await main(process.argv.slice(2));
