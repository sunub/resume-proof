# Task: CLI commands extract and claims
ALLOW: cli/commands/extract cli/commands/claims
SCENARIOS:


## `extract <pdf> [--raw]` in cli/commands/extract.ts
Reads the PDF bytes, calls `classifyPdf` (src/pdf-ingest) and `extractBlocks` (throws a guidance message for non-text PDFs; let it propagate as the error). Unless `--raw`, loads `createKiwiScorer()` and applies `mergeBrokenLines` (src/line-merge). Result: `{ verdict, guidance, blocks }` where verdict/guidance come from the classification and blocks are `Block[]`. With `--raw` the Kiwi scorer must not be created.

## `claims <blocks.json> [--supplied <file>]` in cli/commands/claims.ts
Reads `Block[]` (bare array or `{ "blocks": [...] }`). Calls `extractClaims`; when `--supplied` is given, reads `SuppliedClaim[]` (`{ kind, value }`, the company and tech names the caller read from the document) and calls `attachSuppliedClaims`, appending the attached claims. Result: `{ claims, unmatched }` (`unmatched` is `[]` without `--supplied`). Import from src/claim-extract.

Tests must cover: extract on g01 contains the truth values "0.65", "38%" in the joined block text; `--raw` returns more blocks than merged on g10 and does not need Kiwi; g07 rejects with the guidance text; claims from blocks built via extract, a supplied company found and a supplied company missing ending in `unmatched`.

## CLI conventions (read cli/main.ts, cli/io.ts and AGENTS.md first)
- A command is a file `cli/commands/<name>.ts` exporting `run(args: string[]): Promise<unknown>`. `cli/main.ts` dispatches `node cli/main.ts <name> [args]`, prints `JSON.stringify(result, null, 2)` to stdout, errors go to stderr (exit 1; `UsageError` exits 2). Do NOT edit `cli/main.ts` or `cli/io.ts`; use their helpers (`parseCommandArgs`, `readJson`, `requirePositional`, `flagString`, `flagNumber`, `UsageError`). Extra helper files are allowed only as `cli/commands/<your-command>-*.ts`.
- `cli/` is the composition root: it may import any `src/<feature>/index.ts` with a relative path like `../../src/pdf-ingest/index.ts` (where a feature has no `index.ts`, import the specific file). It contains NO decision logic: it only reads files, calls feature functions, and shapes the JSON result. If you find yourself writing a rule (thresholds, regexes, scoring), stop: it belongs in a `src/` feature, which you may not edit.
- No comments in code. No new dependencies. Do not edit anything outside ALLOW.
- Input files are JSON. Where a file may be either a bare array or an object that wraps it (for example `{ "claims": [...] }` written by another command), accept both.
- Tests: colocated `cli/commands/<name>.test.ts` calling `run([...])` directly with temp files from `mkdtempSync(join(tmpdir(), ...))`; add one smoke test per command through `spawnSync("node", ["cli/main.ts", ...])` that checks exit code 0 and parseable JSON. Use fixtures from `golden/pdf/` (g01-resume-row-pair.pdf and its .truth.json, g10-hyphenless-wrap.pdf, g07-scanned-image-only.pdf) and `.claude/skills/*/rubric.json` where relevant; never use `data/`.
- When done run `npm run typecheck` and `npm test`, then reply with one short line.
