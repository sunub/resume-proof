import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyPdf, type PdfVerdict } from "./classify-pdf.ts";

const ROOT = new URL("../../", import.meta.url);

const synthetic: [string, PdfVerdict][] = [
  ["golden/pdf/g01-resume-row-pair.pdf", "TEXT_OK"],
  ["golden/pdf/g07-scanned-image-only.pdf", "IMAGE_ONLY"],
  ["golden/pdf/g08-partial-scan.pdf", "PARTIAL_SCAN"],
  ["golden/pdf/g13-oversize-31pages.pdf", "TOO_MANY_PAGES"],
];

const real: [string, PdfVerdict][] = [
  ["data/resume/resume1.pdf", "NOT_A_DOCUMENT"],
  ["data/resume/resume2.pdf", "TEXT_OK"],
  ["data/resume/resume3.pdf", "TEXT_OK"],
];

const register = (cases: [string, PdfVerdict][], skipWhenMissing: boolean) => {
  for (const [file, expected] of cases) {
    const url = new URL(file, ROOT);
    const skip = skipWhenMissing && !existsSync(url) && "로컬 전용 파일 없음";
    test(`${file} → ${expected}`, { skip }, async () => {
      const result = await classifyPdf(readFileSync(url));
      assert.equal(result.verdict, expected, JSON.stringify(result.pages));
    });
  }
};

register(synthetic, false);
register(real, true);

test("판정 결과는 안내문과 쪽별 정보를 구조화해서 반환한다", async () => {
  const result = await classifyPdf(readFileSync(new URL("golden/pdf/g07-scanned-image-only.pdf", ROOT)));
  assert.ok(result.guidance.length > 0);
  assert.ok(result.pages.every((page) => page.page >= 1 && typeof page.kind === "string"));
});
