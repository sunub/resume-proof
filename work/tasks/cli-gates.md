# Task: CLI commands check-facts, check-consistency, canonical
ALLOW: cli/commands/check-facts cli/commands/check-consistency cli/commands/canonical
SCENARIOS:


## `check-facts <claims.json> <canonical-claims.json> [--aliases <file>]` in cli/commands/check-facts.ts
Reads two Claim lists (bare array or `{ "claims": [...] }`) and optional `string[][]` aliases. Result is the `Verdict` from `checkFacts` (src/fact-gate/check-facts.ts, no index.ts there).

## `check-consistency <resume-claims.json> <portfolio-claims.json> [--aliases <file>]` in cli/commands/check-consistency.ts
Same input shapes. Result is the `ConsistencyResult` from `checkConsistency(resume, portfolio, aliases)` (src/consistency).

## `canonical <check|propose|confirm> ...` in cli/commands/canonical.ts
- `canonical check <cv.md> <fingerprint-file>`: loads the confirmed fingerprint (`loadConfirmedFingerprint`), reads the file text and returns `checkCanonical(text, confirmed)`.
- `canonical propose <cv.md> <proposed.md>`: returns `proposeChange(confirmedText, proposedText)`; it must never write to either file.
- `canonical confirm <cv.md> <fingerprint-file> --yes`: saves `fingerprint(text)` with `saveConfirmedFingerprint` and returns `{ status: "confirmed", fingerprint }`. Without `--yes` it throws `UsageError` and writes nothing. This command exists for the user to confirm text they have personally verified; it is the only writer and never touches the canonical file itself.
- Any other subcommand throws `UsageError`.
Import from src/canonical-guard.

Tests must cover: check-facts with a number present/absent (fail with `claim-unsupported`); aliases making a company equivalent; check-consistency with a number only in the portfolio (`number-mismatch`) and a stronger role verb (`role-verb-stronger`); canonical check unconfirmed → blocked/`unconfirmed`, confirm without `--yes` throws and creates no fingerprint file, confirm with `--yes` then check → ok, edit file then check → blocked/`changed`, propose leaves both files byte-for-byte unchanged and reports a `factChanges` add for an invented "p95 120ms" line.

## CLI conventions (read cli/main.ts, cli/io.ts and AGENTS.md first)
- A command is a file `cli/commands/<name>.ts` exporting `run(args: string[]): Promise<unknown>`. `cli/main.ts` dispatches `node cli/main.ts <name> [args]`, prints `JSON.stringify(result, null, 2)` to stdout, errors go to stderr (exit 1; `UsageError` exits 2). Do NOT edit `cli/main.ts` or `cli/io.ts`; use their helpers (`parseCommandArgs`, `readJson`, `requirePositional`, `flagString`, `flagNumber`, `UsageError`). Extra helper files are allowed only as `cli/commands/<your-command>-*.ts`.
- `cli/` is the composition root: it may import any `src/<feature>/index.ts` with a relative path like `../../src/pdf-ingest/index.ts` (where a feature has no `index.ts`, import the specific file). It contains NO decision logic: it only reads files, calls feature functions, and shapes the JSON result. If you find yourself writing a rule (thresholds, regexes, scoring), stop: it belongs in a `src/` feature, which you may not edit.
- No comments in code. No new dependencies. Do not edit anything outside ALLOW.
- Input files are JSON. Where a file may be either a bare array or an object that wraps it (for example `{ "claims": [...] }` written by another command), accept both.
- Tests: colocated `cli/commands/<name>.test.ts` calling `run([...])` directly with temp files from `mkdtempSync(join(tmpdir(), ...))`; add one smoke test per command through `spawnSync("node", ["cli/main.ts", ...])` that checks exit code 0 and parseable JSON. Use fixtures from `golden/pdf/` (g01-resume-row-pair.pdf and its .truth.json, g10-hyphenless-wrap.pdf, g07-scanned-image-only.pdf) and `.claude/skills/*/rubric.json` where relevant; never use `data/`.
- When done run `npm run typecheck` and `npm test`, then reply with one short line.
