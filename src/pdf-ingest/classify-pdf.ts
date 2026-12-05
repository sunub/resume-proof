import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

export type PageKind = "TEXT" | "IMAGE" | "EMPTY" | "TINY";

export type PdfVerdict =
  | "TEXT_OK"
  | "IMAGE_ONLY"
  | "PARTIAL_SCAN"
  | "NOT_A_DOCUMENT"
  | "TOO_MANY_PAGES";

export type PageReport = {
  page: number;
  kind: PageKind;
  chars: number;
  images: number;
  coverage: number;
  size: string;
};

export type PdfClassification = {
  verdict: PdfVerdict;
  guidance: string;
  pages: PageReport[];
};

export type ClassifyLimits = {
  minPageSidePt: number;
  minTextChars: number;
  imageCoverage: number;
  maxPages: number;
};

export const DEFAULT_LIMITS: ClassifyLimits = {
  minPageSidePt: 200,
  minTextChars: 50,
  imageCoverage: 0.3,
  maxPages: 30,
};

type Matrix = [number, number, number, number, number, number];

const { OPS } = pdfjs;
const IMAGE_OPS: ReadonlySet<number> = new Set([
  OPS.paintImageXObject,
  OPS.paintInlineImageXObject,
  OPS.paintImageMaskXObject,
]);

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
];

type OperatorList = { fnArray: number[]; argsArray: unknown[] };

const measureImages = (operators: OperatorList): { area: number; count: number } => {
  let matrix = IDENTITY;
  const saved: Matrix[] = [];
  let area = 0;
  let count = 0;
  operators.fnArray.forEach((fn, index) => {
    if (fn === OPS.save) saved.push(matrix);
    else if (fn === OPS.restore) matrix = saved.pop() ?? matrix;
    else if (fn === OPS.transform) matrix = multiply(matrix, operators.argsArray[index] as Matrix);
    else if (IMAGE_OPS.has(fn)) {
      count += 1;
      area += Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]);
    }
  });
  return { area, count };
};

const classifyPage = (
  chars: number,
  coverage: number,
  shortSide: number,
  limits: ClassifyLimits,
): PageKind => {
  if (shortSide < limits.minPageSidePt) return "TINY";
  if (chars >= limits.minTextChars) return "TEXT";
  if (coverage >= limits.imageCoverage) return "IMAGE";
  return "EMPTY";
};

const decide = (
  pages: PageReport[],
  limits: ClassifyLimits,
): Pick<PdfClassification, "verdict" | "guidance"> => {
  const kinds = new Set(pages.map((page) => page.kind));
  if (pages.length > limits.maxPages) {
    return { verdict: "TOO_MANY_PAGES", guidance: `${limits.maxPages}쪽을 초과했습니다.` };
  }
  if ([...kinds].every((kind) => kind === "TINY" || kind === "EMPTY")) {
    return {
      verdict: "NOT_A_DOCUMENT",
      guidance:
        "글자도 이미지도 없는 파일입니다. 내보내기 중 이미지가 누락됐을 수 있습니다. 파일을 확인해 주세요.",
    };
  }
  if ([...kinds].every((kind) => kind === "IMAGE")) {
    return {
      verdict: "IMAGE_ONLY",
      guidance:
        "글자가 선택되지 않는 이미지 PDF입니다. 글자가 선택되는 PDF나 Markdown(.md)으로 제출해 주세요.",
    };
  }
  if (kinds.has("IMAGE")) {
    const imagePages = pages.filter((page) => page.kind === "IMAGE").map((page) => page.page);
    return {
      verdict: "PARTIAL_SCAN",
      guidance: `${imagePages.join(", ")}쪽이 이미지입니다. 해당 쪽은 텍스트로 제출해 주세요.`,
    };
  }
  return { verdict: "TEXT_OK", guidance: "" };
};

export const classifyPdf = async (
  bytes: Uint8Array,
  limits: ClassifyLimits = DEFAULT_LIMITS,
): Promise<PdfClassification> => {
  const document = await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    stopAtErrors: true,
  }).promise;
  const pages: PageReport[] = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const page = await document.getPage(number);
    const width = page.view[2] - page.view[0];
    const height = page.view[3] - page.view[1];
    const content = await page.getTextContent();
    const chars = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join("")
      .replace(/\s/g, "").length;
    const images = measureImages(await page.getOperatorList());
    const coverage = images.area / (width * height);
    pages.push({
      page: number,
      kind: classifyPage(chars, coverage, Math.min(width, height), limits),
      chars,
      images: images.count,
      coverage: Number(coverage.toFixed(2)),
      size: `${Math.round(width)}x${Math.round(height)}`,
    });
  }
  return { ...decide(pages, limits), pages };
};
