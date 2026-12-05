# Task: CLI commands metrics-resume and metrics-web
ALLOW: cli/commands/metrics-resume cli/commands/metrics-web
SCENARIOS:


## `metrics-resume <blocks.json> [--requirements <file>]` in cli/commands/metrics-resume.ts
Reads `Block[]` (bare array or `{ "blocks": [...] }`). Result: `{ achievement, problemSolving, jobFit }` from `achievementBullets`, `problemSolvingEvidence`, and (only when `--requirements` is given, a `Requirement[]` JSON file) `jobFit`; `jobFit` is `null` otherwise. Import the specific files in src/resume-metrics (no index.ts there; do not add one).

## `metrics-web <url> [--runs <n>] [--timeout-ms <n>]` in cli/commands/metrics-web.ts
Result is the `SiteMetrics` from `measureSite(url, { runs, timeoutMs })` (src/web-metrics); pass only the options that were given.

Tests must cover: metrics-resume on fake blocks built from `golden/pdf/g01-resume-row-pair.truth.json` `pairs[].bullets` (5 bullets, ratio 1) with and without requirements (jobFit null vs covered/uncovered); metrics-web against a local `node:http` server with one tiny page (runs 1), plus an unreachable URL rejecting; invalid `--runs abc` throws `UsageError`.

## CLI conventions (read cli/main.ts, cli/io.ts and AGENTS.md first)
- A command is a file `cli/commands/<name>.ts` exporting `run(args: string[]): Promise<unknown>`. `cli/main.ts` dispatches `node cli/main.ts <name> [args]`, prints `JSON.stringify(result, null, 2)` to stdout, errors go to stderr (exit 1; `UsageError` exits 2). Do NOT edit `cli/main.ts` or `cli/io.ts`; use their helpers (`parseCommandArgs`, `readJson`, `requirePositional`, `flagString`, `flagNumber`, `UsageError`). Extra helper files are allowed only as `cli/commands/<your-command>-*.ts`.
- `cli/` is the composition root: it may import any `src/<feature>/index.ts` with a relative path like `../../src/pdf-ingest/index.ts` (where a feature has no `index.ts`, import the specific file). It contains NO decision logic: it only reads files, calls feature functions, and shapes the JSON result. If you find yourself writing a rule (thresholds, regexes, scoring), stop: it belongs in a `src/` feature, which you may not edit.
- No comments in code. No new dependencies. Do not edit anything outside ALLOW.
- Input files are JSON. Where a file may be either a bare array or an object that wraps it (for example `{ "claims": [...] }` written by another command), accept both.
- Tests: colocated `cli/commands/<name>.test.ts` calling `run([...])` directly with temp files from `mkdtempSync(join(tmpdir(), ...))`; add one smoke test per command through `spawnSync("node", ["cli/main.ts", ...])` that checks exit code 0 and parseable JSON. Use fixtures from `golden/pdf/` (g01-resume-row-pair.pdf and its .truth.json, g10-hyphenless-wrap.pdf, g07-scanned-image-only.pdf) and `.claude/skills/*/rubric.json` where relevant; never use `data/`.
- When done run `npm run typecheck` and `npm test`, then reply with one short line.
