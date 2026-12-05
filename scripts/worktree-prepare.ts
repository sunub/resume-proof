import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const NAME_PATTERN = /^[a-z0-9-]+$/;

const run = (command: string, args: string[]): void => {
  const result = spawnSync(command, args, { cwd: ROOT, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed: ${result.stderr.trim()}`);
  }
};

const prepare = (name: string | undefined) => {
  if (!name || !NAME_PATTERN.test(name)) throw new Error("usage: worktree-prepare.ts <name>");
  const taskFile = join(ROOT, "work/tasks", `${name}.md`);
  if (!existsSync(taskFile)) throw new Error(`missing task spec: ${taskFile}`);
  const worktree = join(`${ROOT}-wt`, name);
  if (existsSync(worktree)) throw new Error(`worktree already exists: ${worktree}`);
  run("git", ["worktree", "add", "-q", worktree, "-b", `worker/${name}`]);
  run("cp", ["-Rc", join(ROOT, "node_modules"), join(worktree, "node_modules")]);
  const models = join(ROOT, "models");
  if (existsSync(models)) run("cp", ["-Rc", models, join(worktree, "models")]);
  return { name, worktree, branch: `worker/${name}` };
};

try {
  console.log(JSON.stringify(prepare(process.argv[2])));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
