# Task: shared noun-form verb detection for role verbs
ALLOW: src/claim-extract/ src/shared/claim/ src/resume-metrics/
SCENARIOS:


Two features now detect an action stem followed by a verb form with separate, inconsistent rules: `src/resume-metrics/action-verb.ts` accepts conjugations or a noun-form word boundary; `src/claim-extract/extract-claims.ts` accepts only conjugations, so noun-form resume lines such as "검색 파이프라인 설계 및 구축" yield no role-verb Claims and the consistency gate silently misses them. Fix by sharing one rule:
1. Create `src/shared/claim/verb-form.ts` exporting a function that builds the matcher from a list of stems: a stem followed by a conjugation ending (하여 하며 하고 하 했 해 한 함 할 됨 되) OR a noun-form boundary (end of string, whitespace, one of `. , ) ] ·`, or the connectors/particles 및 을 를 으로 로 에서 에 과 와 /). A stem followed by 자 서 체 물 or any other syllable must NOT match (개발자, 지원서, 구현체 stay unmatched). Move the existing tests of this rule next to it.
2. Make `src/resume-metrics/action-verb.ts` and `src/claim-extract/extract-claims.ts` use it (keep their own stem lists; keep their exported names and behavior for the existing accepted forms).
3. Add tests: noun-form "RAG 파이프라인 설계 및 구축" yields role-verb claims `설계`; "백엔드 개발자", "지원서 작성" (지원 followed by 서) yield none for those stems; conjugated forms still work; resume-metrics tests still pass unchanged where their definitions did not change. Keep every existing test title that remains valid.
Run `npm run typecheck` and `npm test`, then reply with one short line.

## CLI conventions (read cli/main.ts, cli/io.ts and AGENTS.md first)
- A command is a file `cli/commands/<name>.ts` exporting `run(args: string[]): Promise<unknown>`. `cli/main.ts` dispatches `node cli/main.ts <name> [args]`, prints `JSON.stringify(result, null, 2)` to stdout, errors go to stderr (exit 1; `UsageError` exits 2). Do NOT edit `cli/main.ts` or `cli/io.ts`; use their helpers (`parseCommandArgs`, `readJson`, `requirePositional`, `flagString`, `flagNumber`, `UsageError`). Extra helper files are allowed only as `cli/commands/<your-command>-*.ts`.
- `cli/` is the composition root: it may import any `src/<feature>/index.ts` with a relative path like `../../src/pdf-ingest/index.ts` (where a feature has no `index.ts`, import the specific file). It contains NO decision logic: it only reads files, calls feature functions, and shapes the JSON result. If you find yourself writing a rule (thresholds, regexes, scoring), stop: it belongs in a `src/` feature, which you may not edit.
- No comments in code. No new dependencies. Do not edit anything outside ALLOW.
- Input files are JSON. Where a file may be either a bare array or an object that wraps it (for example `{ "claims": [...] }` written by another command), accept both.
- Tests: colocated `cli/commands/<name>.test.ts` calling `run([...])` directly with temp files from `mkdtempSync(join(tmpdir(), ...))`; add one smoke test per command through `spawnSync("node", ["cli/main.ts", ...])` that checks exit code 0 and parseable JSON. Use fixtures from `golden/pdf/` (g01-resume-row-pair.pdf and its .truth.json, g10-hyphenless-wrap.pdf, g07-scanned-image-only.pdf) and `.claude/skills/*/rubric.json` where relevant; never use `data/`.
- When done run `npm run typecheck` and `npm test`, then reply with one short line.
