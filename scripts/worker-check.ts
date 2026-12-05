import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const BASE_BRANCH = "main";
const TITLE = /test\("([^"]+)"/g;
const TODO_MARKER = /todo:\s*true/;
const FAILURE_LINE = /✖|error TS|Error|expected|actual|Cannot find/;
const EXCERPT_LINES = 40;

type Spec = { allow: string[]; scenarios: string[] };

const git = (cwd: string, args: string[]) => spawnSync("git", args, { cwd, encoding: "utf8" });

const readOrEmpty = (path: string): string => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
};

const readSpec = (name: string): Spec => {
  const text = readFileSync(join(ROOT, "work/tasks", `${name}.md`), "utf8");
  const field = (key: string): string[] =>
    text.match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1]?.trim().split(/\s+/) ?? [];
  return { allow: field("ALLOW"), scenarios: field("SCENARIOS") };
};

const changedPaths = (worktree: string): string[] =>
  git(worktree, ["status", "--porcelain", "--untracked-files=all"])
    .stdout.split("\n")
    .filter(Boolean)
    .map((line) => line.slice(3).split(" -> ").pop() ?? "");

const revertOutOfScope = (worktree: string, allow: string[]): string[] => {
  const violations = changedPaths(worktree).filter(
    (path) => !allow.some((prefix) => path.startsWith(prefix)),
  );
  for (const path of violations) {
    const tracked = git(worktree, ["ls-files", "--error-unmatch", "--", path]).status === 0;
    if (tracked) git(worktree, ["checkout", "--", path]);
    else rmSync(join(worktree, path), { recursive: true, force: true });
  }
  return violations;
};

const titlesOf = (source: string): string[] =>
  [...source.matchAll(TITLE)].map((match) => match[1] ?? "");

const missingTitles = (worktree: string, scenarios: string[]): string[] => {
  const base = git(worktree, ["merge-base", "HEAD", BASE_BRANCH]).stdout.trim();
  return scenarios.flatMap((scenario) => {
    const file = `tests/scenarios/${scenario}.test.ts`;
    const original = titlesOf(git(worktree, ["show", `${base}:${file}`]).stdout);
    const current = readOrEmpty(join(worktree, file));
    return original
      .filter((title) => !current.includes(`"${title}"`))
      .map((title) => `${scenario}: ${title}`);
  });
};

const scenariosWithTodo = (worktree: string, scenarios: string[]): string[] =>
  scenarios.filter((scenario) =>
    TODO_MARKER.test(readOrEmpty(join(worktree, `tests/scenarios/${scenario}.test.ts`))),
  );

const runNpm = (worktree: string, script: string) => {
  const result = spawnSync("npm", ["run", script], {
    cwd: worktree,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return { exit: result.status ?? 1, output: `${result.stdout}${result.stderr}` };
};

const summaryCount = (output: string, label: string): number =>
  Number(output.match(new RegExp(`ℹ ${label} (\\d+)`))?.[1] ?? 0);

const check = (name: string | undefined) => {
  if (!name) throw new Error("usage: worker-check.ts <name>");
  const worktree = join(`${ROOT}-wt`, name);
  const spec = readSpec(name);
  const scopeReverted = revertOutOfScope(worktree, spec.allow);
  const missing = missingTitles(worktree, spec.scenarios);
  const todoScenarios = scenariosWithTodo(worktree, spec.scenarios);
  const typecheck = runNpm(worktree, "typecheck");
  const tests = runNpm(worktree, "test");
  const outputDir = join(ROOT, "work/runs", name);
  mkdirSync(outputDir, { recursive: true });
  const logFile = join(outputDir, `check-${Date.now()}.txt`);
  const combined = `${typecheck.output}\n${tests.output}`;
  writeFileSync(logFile, combined);
  return {
    name,
    ok:
      typecheck.exit === 0 &&
      tests.exit === 0 &&
      scopeReverted.length === 0 &&
      missing.length === 0 &&
      todoScenarios.length === 0,
    allowed: spec.allow,
    scopeReverted,
    missingTitles: missing,
    todoScenarios,
    typecheckExit: typecheck.exit,
    testExit: tests.exit,
    tests: {
      pass: summaryCount(tests.output, "pass"),
      fail: summaryCount(tests.output, "fail"),
      todo: summaryCount(tests.output, "todo"),
    },
    failureExcerpt: combined
      .split("\n")
      .filter((line) => FAILURE_LINE.test(line))
      .slice(0, EXCERPT_LINES),
    logFile,
  };
};

try {
  console.log(JSON.stringify(check(process.argv[2]), null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
