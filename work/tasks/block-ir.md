# Task: text PDF to Block IR (scenario 01)
ALLOW: src/pdf-ingest/ tests/scenarios/01-text-pdf-block-ir.test.ts
SCENARIOS: 01-text-pdf-block-ir

Extend the feature folder `src/pdf-ingest/`. It may import only its own files, `src/shared/`, and external packages. Use `pdfjs-dist` exactly the way `src/pdf-ingest/classify-pdf.ts` already does (same `legacy/build/pdf.mjs` import). Do NOT change the behavior of `classifyPdf`. Do NOT modify `src/shared/` (the `Block` contract in `src/shared/document/block.ts` is fixed: `{ id, page, text, source, quote }`). Do NOT add dependencies.

## API
`extractBlocks(bytes: Uint8Array): Promise<Block[]>` in `src/pdf-ingest/extract-blocks.ts`, exported from `src/pdf-ingest/index.ts` together with the existing exports (create `index.ts` if missing).

## Behavior
1. Call `classifyPdf(bytes)` first. If its verdict is `NOT_A_DOCUMENT`, `IMAGE_ONLY`, or `TOO_MANY_PAGES`, throw an `Error` whose message is the classifier's `guidance`. For `TEXT_OK` and `PARTIAL_SCAN`, extract blocks only from pages whose classification `kind` is `TEXT`; pages of any other kind produce no blocks.
2. Reading order must come from page coordinates, never from the order of the text items in the content stream (real Figma PDFs have items out of visual order). For each page: ignore items whose string is empty or only whitespace; group items into visual lines, where two items belong to the same line when their baseline y (`transform[5]`) differs by at most 3 points; order lines top to bottom (larger y first); order items inside a line left to right (smaller `transform[4]` first).
3. Join the items of a line into one string. Insert a single space between two adjacent items only when the horizontal gap (next item x minus previous item x plus previous width) is larger than 0.25 times the previous item's height and neither side already ends or begins with whitespace; otherwise join without a space (real Google Docs PDFs emit one item per Korean glyph, which must come out as unbroken words).
4. One `Block` per visual line. `quote` is the joined string before normalization (trimmed). `text` is `quote.normalize("NFC")`. `source` is `"text-layer"`. `page` is the 1-based page number. `id` is `p<page>-l<n>` where n is the 1-based line index on that page; ids are unique within one file.
5. Do not merge lines into paragraphs and do not repair line breaks inside words (a later stage does that).
6. Skip lines whose text is empty after trimming.

## Tests
Make real, keep every title EXACTLY, do not delete or rename titles: tests/scenarios/01-text-pdf-block-ir.test.ts. Use the synthetic PDFs under `golden/pdf/` (readFileSync with a path relative to the repository root via `new URL("../../", import.meta.url)`), which are always available. `golden/pdf/g01-resume-row-pair.truth.json` has `claims[].values` (strings such as "0.65", "38%", "120건") and `mustKeepAdjacent[]` (`anchor` text and the `followedBy` sentence).
- For `g01-resume-row-pair.pdf`: every value in `claims[].values` appears in the joined `text` of the blocks; for each `mustKeepAdjacent` entry the anchor text and the first 10 characters of `followedBy` occur in the same block or in two consecutive blocks (consecutive in the returned array order).
- Every block has `source === "text-layer"`, `page >= 1`, a non-empty `quote`, and ids are unique across the whole result; run this on `g01`, `g03-resume-single-link.pdf`, and `g04-resume-letterspaced.pdf`.
- `g07-scanned-image-only.pdf` makes `extractBlocks` throw; `g08-partial-scan.pdf` returns blocks only from page 1.
- Blocks of page N all come before blocks of page N+1 in the returned array.
Add unit tests next to the code in src/pdf-ingest/extract-blocks.test.ts for the line grouping and joining rules (build input from small fake item lists by factoring the grouping into a pure function that takes `{ str, x, y, width, height }` items; export it for testing).
