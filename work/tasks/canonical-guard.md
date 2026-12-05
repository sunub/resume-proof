# Task: canonical text protection (scenario 09)
ALLOW: src/canonical-guard/ tests/scenarios/09-canonical-protection.test.ts
SCENARIOS: 09-canonical-protection

Implement the feature folder `src/canonical-guard/`. It may import only its own files, `src/shared/`, and external packages (use `node:crypto`, `node:fs`). Do NOT add dependencies.

## Background and invariants
The canonical text is the user-confirmed resume (`cv.md`). Automated loops must never change it. The system never writes the canonical file. If a change is wanted, the system only produces a pending change request; the user applies it by hand and then confirms, and only then is a new fingerprint recorded. These invariants are the whole point:
- No function in this folder writes, appends, renames, or deletes the canonical file.
- The only file this folder ever writes is the fingerprint file, whose path the caller passes in.

## API (each in its own file, re-exported from `src/canonical-guard/index.ts`)
1. `fingerprint(text: string): string` in `fingerprint.ts`: SHA-256 of the UTF-8 text, lowercase hex.
2. `checkCanonical(current: string, confirmedFingerprint: string | undefined): CanonicalCheck` in `check-canonical.ts`. `CanonicalCheck` is `{ status: "ok" } | { status: "blocked"; reason: "unconfirmed" | "changed" }`. `undefined` confirmed fingerprint gives blocked/`unconfirmed`; a different fingerprint gives blocked/`changed`; equal gives ok.
3. `proposeChange(confirmed: string, proposed: string): ChangeRequest` in `propose-change.ts`. Pure function, no I/O. `ChangeRequest` is `{ status: "pending"; requiresUserConfirmation: true; diff: DiffLine[]; factChanges: FactChange[] }` where `DiffLine = { op: "add" | "remove"; line: string }` and `FactChange = { kind: "number" | "period"; value: string; op: "add" | "remove" }`.
   - `diff`: line-based diff of `confirmed` against `proposed` computed with a longest-common-subsequence over lines (no dependency); unchanged lines are not included. Identical inputs give an empty diff.
   - `factChanges`: extract numbers and periods from every added line (op "add") and every removed line (op "remove"). Numbers: the regex `\d[\d,.]*\s?(?:%|배|ms|s|명|건|만|천만|억|초)?` matched on the line, trimmed. Periods: `\d{4}[.\-/]\s?\d{1,2}` or `\d{4}년\s?\d{1,2}월`. A value that appears in both an added line and a removed line is still reported on each side. Company names are not detected by code (every change needs confirmation anyway); do not attempt it.
4. `loadConfirmedFingerprint(file: string): string | undefined` and `saveConfirmedFingerprint(file: string, value: string): void` in `fingerprint-store.ts`. Load returns `undefined` when the file does not exist and trims trailing whitespace otherwise. Save writes the value plus a newline, creating parent directories if needed. This is the only module in the folder that imports `node:fs` write functions.

## Tests
Make real, keep every title EXACTLY, do not delete or rename titles: tests/scenarios/09-canonical-protection.test.ts. The scenario simulates a loop trying to raise its score by adding an invented metric to the canonical text: build a canonical text, compute and save its fingerprint in a temp directory (`node:os` tmpdir + `mkdtempSync`), write the canonical text to a temp file, call `proposeChange` with a text that adds a line containing "p95 120ms", and assert: the result is `pending` with `requiresUserConfirmation === true`, `factChanges` contains an "add" of a number containing 120, the canonical file on disk is byte-for-byte unchanged afterwards, and `checkCanonical` of the unchanged file against the saved fingerprint is `ok`. Then simulate someone editing the file directly and assert `checkCanonical` returns blocked/`changed`. Also assert a missing fingerprint file gives blocked/`unconfirmed`.
Add unit tests next to the code in src/canonical-guard/*.test.ts, including a static test that scans the source files of this folder (excluding test files and `fingerprint-store.ts`) and asserts they contain none of `writeFile`, `appendFile`, `rename`, `unlink`, `rm(`, `createWriteStream`.
