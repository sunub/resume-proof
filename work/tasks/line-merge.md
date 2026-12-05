# Task: Korean line-break merge (scenario 03)
ALLOW: src/line-merge/ tests/scenarios/03-korean-line-break-merge.test.ts
SCENARIOS: 03-korean-line-break-merge

Create the feature folder `src/line-merge/`. It may import only its own files, `src/shared/`, and external packages (`kiwi-nlp` is installed; do not add dependencies; do not modify package.json). Do NOT modify `src/shared/` (Block contract `{ id, page, text, source, quote }` is fixed). The scenario file imports `extractBlocks` from `../../src/pdf-ingest/index.ts` (allowed for scenario tests) and this feature.

## Background
`extractBlocks` returns one Block per visual line. Narrow columns break Korean words mid-word without a hyphen (e.g. lines "사내 문서 검색 RAG 파" / "이프라인을 설계해 검색"). Joining lines blindly with a space gives "파 이프라인"; gluing gives wrong results for ordinary word boundaries ("검색" / "정확도" must become "검색 정확도"). Decide per line pair with Kiwi.

## Files
1. `kiwi-scorer.ts`: `createKiwiScorer(modelDir?: string): Promise<JoinScorer>`. Loads Kiwi via `KiwiBuilder.create(<path to node_modules/kiwi-nlp/dist/kiwi-wasm.wasm>)` and `build({ modelFiles })`. `modelFiles` is an object mapping each file name in the model directory (combiningRule.txt, cong.mdl, contraction.dict, default.dict, dialect.dict, extract.mdl, multi.dict, nounchr.mdl, sj.morph, typo.dict) to its bytes (`readFileSync`). Default `modelDir` is `<repo root>/models/kiwi` (resolve from `import.meta.dirname`; run `node scripts/fetch-kiwi-model.ts` is NOT needed, the folder already exists in your worktree). Resolve the wasm path with `createRequire(import.meta.url).resolve("kiwi-nlp/package.json")` then `dist/kiwi-wasm.wasm` beside it. The scorer maps `(tail, head)` to `{ spaced: kiwi.analyze(`${tail} ${head}`).score, merged: kiwi.analyze(`${tail}${head}`).score }`. Build the model once per `createKiwiScorer` call (it takes about 1 second and 900MB, so tests must create it once per test file and reuse it).
   `export type JoinScorer = (tail: string, head: string) => { spaced: number; merged: number }` lives in `join-scorer.ts` (types only, no Kiwi import) so `merge-lines.ts` and its unit tests do not load Kiwi.
2. `merge-lines.ts`: `mergeBrokenLines(blocks: Block[], score: JoinScorer): Block[]`. Pure and synchronous. Input blocks are in reading order (from `extractBlocks`).
   Per page, let `maxLen` be the largest `[...block.text].length` among that page's blocks. A block B continues the previous block A (same page, directly consecutive) only when ALL hold:
   - A is "full": `[...A.text].length >= 0.7 * maxLen` of that page;
   - A.text does not end with one of `. ! ? 。 ） )` ... use exactly this set: `.`, `!`, `?`, `。`, `…`;
   - B.text does not start with a bullet or list marker: one of `-`, `•`, `·`, `▪`, `○`, `※`, `*`, or digits followed by `.` or `)`.
   When B continues A, choose the joiner: let `tail` be the last space-separated token of A.text and `head` the first token of B.text. If the last character of A.text and the first character of B.text are both Hangul syllables (`/[가-힣]/`) AND `score(tail, head).merged > score(tail, head).spaced` (strictly greater), join with `""`; otherwise join with `" "`. A continued block can continue again (chain), comparing each new pair.
   The merged Block keeps A's `id` and `page`, `source` stays `"text-layer"`, `text` is the joined texts, and `quote` is the quotes joined with `"\n"`. Blocks that do not continue anything are returned unchanged (same object contents). Never merge across pages.
3. `index.ts` re-exporting `mergeBrokenLines`, `createKiwiScorer`, and the `JoinScorer` type.

## Tests
Make real, keep every title EXACTLY, do not delete or rename titles: tests/scenarios/03-korean-line-break-merge.test.ts.
- Title 1 ("어절 중간에서 끊긴 줄(있/습니다)은 하나의 어절로 병합된다"): extract blocks from `golden/pdf/g10-hyphenless-wrap.pdf`, merge with the real Kiwi scorer, and assert that the merged block texts, normalized with NFC, equal `golden/pdf/g10-hyphenless-wrap.truth.json` `originalSentences` exactly and in order, after removing blocks whose text is one of the headings "한도윤", "경력", "(주)가상테크" (the first three blocks, which are not sentences). Also assert the number of remaining blocks equals the number of `originalSentences`.
- Title 2 ("정상 어절 경계(시켜/이미지)는 병합되지 않는다"): with the real Kiwi scorer, build two fake page-1 Blocks that are "full" (use text such as "문서 속 텍스트를 추출하도록 시켜" and "이미지 파일에서 글자를 읽는다") and assert the merged result is ONE block whose text contains "시켜 이미지" (joined with a space, not glued). If Kiwi's real score makes the glued form win here, do NOT change the assertion or the scorer rule to hide it: report this in your final reply instead.
Share one scorer per test file (create it once at the top with top-level await).
Unit tests next to the code in `src/line-merge/merge-lines.test.ts` use a fake `JoinScorer` (no Kiwi) and cover: the 0.7 fullness rule, each sentence-ending character, each bullet marker, no merge across pages, chained merging, merged quote joined with "\n", and the strictly-greater rule (a tie joins with a space).
