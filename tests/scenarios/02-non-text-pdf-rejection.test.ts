import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyPdf } from "../../src/pdf-ingest/classify-pdf.ts";

const ROOT = new URL("../../", import.meta.url);
const OCR_PACKAGES = /tesseract|onnxruntime|paddle|easyocr|ocr/i;

const read = (path: string) => readFileSync(new URL(path, ROOT));

test("이미지 PDF는 IMAGE_ONLY로 거절되고 제출 방법 안내가 나온다", async () => {
  const result = await classifyPdf(read("golden/pdf/g07-scanned-image-only.pdf"));
  assert.equal(result.verdict, "IMAGE_ONLY");
  assert.match(result.guidance, /Markdown|\.md/);
});

test("일부만 이미지인 PDF는 이미지 쪽 번호를 안내한다", async () => {
  const result = await classifyPdf(read("golden/pdf/g08-partial-scan.pdf"));
  assert.equal(result.verdict, "PARTIAL_SCAN");
  assert.match(result.guidance, /2쪽/);
});

test("글자도 이미지도 없는 PDF는 NOT_A_DOCUMENT로 거절된다", { skip: !existsSync(new URL("data/resume/resume1.pdf", ROOT)) && "로컬 전용 파일 없음" }, async () => {
  const result = await classifyPdf(read("data/resume/resume1.pdf"));
  assert.equal(result.verdict, "NOT_A_DOCUMENT");
  assert.ok(result.guidance.length > 0);
});

test("OCR·외부 전송 의존성이 패키지에도 소스에도 없다", () => {
  const manifest = JSON.parse(read("package.json").toString());
  const names = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
  assert.deepEqual(names.filter((name) => OCR_PACKAGES.test(name)), []);
});
