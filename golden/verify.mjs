// 골든셋 검증기.
// 1) 구조 검증(실패 시 exit 1): 각 PDF가 truth에 적힌 결함을 실제로 가지고 있는가(쪽수, 텍스트 레이어 유무, 자모/강희부수/리가처, Rotate, 링크).
// 2) 기준선 측정(정보용): career-ops pdf-text.mjs와 같은 방식의 pdfjs-dist 추출이 정답을 얼마나 복원하는가.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "pdf");
const PAGES = { "g05-portfolio-slides": 3, "g08-partial-scan": 2, "g13-oversize-31pages": 31 };
const strip = (s) => s.replace(/\s+/g, "");

async function extract(file) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(file)), useSystemFonts: true, verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const { items } = await page.getTextContent();
    const text = items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join("");
    const links = (await page.getAnnotations()).filter((a) => a.subtype === "Link" && a.url).map((a) => a.url);
    pages.push({ text, links, rotate: page.rotate });
  }
  return pages;
}

const rows = [];
let failed = 0;
for (const tf of readdirSync(DIR).filter((f) => f.endsWith(".truth.json")).sort()) {
  const t = JSON.parse(readFileSync(join(DIR, tf), "utf8"));
  const pages = await extract(join(DIR, `${t.id}.pdf`));
  const raw = pages.map((p) => p.text).join("\n");
  const flat = strip(raw);
  const errs = [];
  const check = (ok, msg) => { if (!ok) errs.push(msg); };

  check(pages.length === (PAGES[t.id] ?? 1), `쪽수 ${pages.length} != ${PAGES[t.id] ?? 1}`);
  const has = (h) => t.hazards.includes(h);
  if (has("no_text_layer")) check(flat.length === 0, "텍스트 레이어가 있음");
  if (has("partial_no_text_layer")) check(strip(pages[0].text).length > 0 && strip(pages[1].text).length === 0, "1쪽 텍스트/2쪽 빈 쪽 구성이 아님");
  if (has("nfd_jamo")) check(/[ᄀ-ᇿ]/.test(raw), "NFD 자모가 텍스트 레이어에 없음");
  if (has("kangxi_radicals")) check(/[⼀-⿟]/.test(raw), "강희부수가 텍스트 레이어에 없음");
  if (has("page_rotate_90")) check(pages[0].rotate === 90, `Rotate=${pages[0].rotate}`);
  if (t.links) for (const l of t.links) check(pages.some((p) => p.links.includes(l.href)), `링크 주석 누락: ${l.href}`);
  if (has("midword_linebreak")) check(t.originalSentences.some((s) => !raw.includes(s)), "단어 중간 줄바꿈이 발생하지 않음");

  // ---- 기준선(정보용) ----
  const info = {};
  if (t.pairs) {
    const bl = t.pairs.flatMap((p) => p.bullets);
    info.bulletRecall = `${bl.filter((b) => flat.includes(strip(b))).length}/${bl.length}`;
  }
  if (t.mustKeepAdjacent) {
    info.pairing = t.mustKeepAdjacent.filter(({ anchor, followedBy }) => {
      const a = flat.indexOf(strip(anchor)), b = flat.indexOf(strip(followedBy));
      if (a < 0 || b < a) return false;
      return !t.pairs.some((p) => { const o = flat.indexOf(strip(p.company)); return p.company !== anchor && o > a && o < b; });
    }).length + `/${t.mustKeepAdjacent.length}`;
  }
  if (t.headings) info.headingIntact = t.headings.filter((h) => flat.includes(h)).length + `/${t.headings.length}`;
  if (t.links) info.linkAnnotations = pages.reduce((n, p) => n + p.links.length, 0);
  if (t.diagramText) info.diagramInBody = t.diagramText.filter((d) => flat.includes(strip(d))).length + `/${t.diagramText.length}`;
  if (t.originalSentences) info.sentenceIntact = t.originalSentences.filter((s) => raw.includes(s)).length + `/${t.originalSentences.length}`;
  if (t.keep) info.keepVisible = t.keep.filter((k) => flat.includes(strip(k))).length + `/${t.keep.length}`;
  if (t.normalization) info.nfkcRecovers = t.normalization.filter(({ raw: r, nfc }) => r.normalize("NFKC") === nfc).length + `/${t.normalization.length}`;
  if (has("kangxi_radicals")) info.nfkcFixesKangxi = t.unrecoverable.every((u) => u.normalize("NFKC") === u) ? "n/a" : "NFKC가 한자로 바꿈(복구 아님)";

  if (errs.length) failed++;
  rows.push({ id: t.id, structure: errs.length ? "FAIL" : "ok", errs: errs.join("; "), info });
}

for (const r of rows) {
  console.log(`${r.structure === "ok" ? "✓" : "✗"} ${r.id.padEnd(26)} ${JSON.stringify(r.info)}${r.errs ? "  !! " + r.errs : ""}`);
}
const sj = JSON.parse(readFileSync(join(DIR, "strings.json"), "utf8"));
for (const s of sj.normalization) {
  const ok = s.raw.normalize("NFKC") === s.expected;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${s.id.padEnd(26)} (문자열) NFKC 복구=${ok}`);
}
console.log(`\n구조 검증: ${rows.length - failed}/${rows.length} 통과`);
process.exit(failed ? 1 : 0);
