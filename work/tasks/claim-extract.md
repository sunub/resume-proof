# Task: extract Claims from Blocks
ALLOW: src/claim-extract/ src/consistency/ src/shared/claim/
SCENARIOS:

Create the feature folder `src/claim-extract/`. It may import only its own files, `src/shared/`, and external packages. Do not add dependencies. Existing tests (including tests/scenarios/05) must keep passing; you may not edit anything under tests/.

## Part 1: move the role-verb strength table to shared
`src/consistency/role-verb-strength.ts` (strength table and `roleVerbStrength`) is now needed by two features. Move it to `src/shared/claim/role-verb.ts` (keep behavior and exported names), update `src/consistency/` to import it from `../shared/claim/role-verb.ts`, delete the old file, and move/keep its tests so they still run (put them next to the new file). Also export from the same shared file `ROLE_VERB_STEMS: string[]` (all 12 stems of the table).

## Part 2: `extractClaims(blocks: Block[]): Claim[]` in `src/claim-extract/extract-claims.ts`, exported via `index.ts`
For each block, in order, using `findNumbers` and `findPeriods` from `src/shared/claim/find-values.ts` (read it and its tests first) and `normalizeValue` from `src/shared/claim/normalize.ts`:
- one `number` Claim per number found, one `period` Claim per period found (periods first in the output for that block, then numbers, then role-verbs; keep text order inside each kind);
- one `role-verb` Claim per occurrence of a stem from `ROLE_VERB_STEMS` that is immediately followed by a verb ending: `하`, `했`, `해`, `한`, `함`, `할`, `하여`, `하며`, `하고`, `됨`, `되` (regex lookahead). A stem followed by anything else is NOT a role verb (for example "개발자", "지원서", "참여자", "구현체" must not match). `value` is the stem.
- every Claim: `kind`, `value` (the matched text), `normalized` (`normalizeValue(kind, value)`), `blockId` (block.id).
Company and tech names are NOT extracted here; they are supplied by the caller. Do not try to detect them.

## Part 3: `attachSuppliedClaims(blocks: Block[], supplied: SuppliedClaim[]): { claims: Claim[]; unmatched: SuppliedClaim[] }` in `attach-supplied-claims.ts`
`SuppliedClaim = { kind: ClaimKind; value: string }`. For each supplied item find the first block (in order) whose text, with all whitespace removed and NFC-normalized and lowercased, contains the supplied value treated the same way. Found: a Claim with `normalized = normalizeValue(kind, value)` and that block's id. Not found: goes to `unmatched` (the caller must report it; a claim with no quote in the document is never accepted).

## Tests (colocated in src/claim-extract/*.test.ts)
- Use `golden/pdf/g01-resume-row-pair.truth.json` (`claims[].values`) with blocks built from `extractBlocks` of `golden/pdf/g01-resume-row-pair.pdf` (import from `../pdf-ingest/index.ts` is NOT allowed in a feature folder; instead read the truth JSON and build fake Blocks from the `pairs[].bullets` text). Assert every value in `claims[].values` is extracted as a number Claim (compare `normalized`), and that `2022.03 - 현재` style period text yields the period Claim `2022.03`.
- Role-verb cases: "설계해" and "개선했습니다" produce claims `설계`, `개선`; "백엔드 개발자", "지원서", "참여자" produce none; "주도하여" yields `주도`.
- Supplied claims: found, not found, whitespace/case/NFD tolerance.
