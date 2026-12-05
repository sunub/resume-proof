import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Block, BlockLayout } from "../shared/document/block.ts";
import { classifyPdf } from "./classify-pdf.ts";

export type PositionedItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

const LINE_TOLERANCE_PT = 3;
const GAP_RATIO = 0.25;
const REJECTED_VERDICTS = new Set(["NOT_A_DOCUMENT", "IMAGE_ONLY", "TOO_MANY_PAGES"]);

const groupIntoLines = (items: PositionedItem[]): PositionedItem[][] => {
  const sorted = items
    .filter((item) => item.str.trim() !== "")
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.y - a.item.y || a.index - b.index)
    .map(({ item }) => item);
  const lines: PositionedItem[][] = [];
  let anchorY = Number.NaN;
  for (const item of sorted) {
    const current = lines[lines.length - 1];
    if (current && Math.abs(item.y - anchorY) <= LINE_TOLERANCE_PT) {
      current.push(item);
    } else {
      lines.push([item]);
      anchorY = item.y;
    }
  }
  return lines.map((line) => line.sort((a, b) => a.x - b.x));
};

const joinLine = (line: PositionedItem[]): string => {
  let joined = "";
  line.forEach((item, index) => {
    const previous = line[index - 1];
    if (previous) {
      const gap = item.x - (previous.x + previous.width);
      const spaced = /\s$/.test(previous.str) || /^\s/.test(item.str);
      if (gap > GAP_RATIO * previous.height && !spaced) joined += " ";
    }
    joined += item.str;
  });
  return joined.trim();
};

const roundTenth = (value: number): number => Math.round(value * 10) / 10;

const measureLine = (line: PositionedItem[]): BlockLayout => {
  const heights = line.map((item) => item.height);
  const maxHeight = Math.max(...heights);
  return {
    left: roundTenth(Math.min(...line.map((item) => item.x))),
    right: roundTenth(Math.max(...line.map((item) => item.x + item.width))),
    height: roundTenth(maxHeight),
    heightSpread: roundTenth(maxHeight - Math.min(...heights)),
  };
};

export type MeasuredLine = { text: string; layout: BlockLayout };

export const buildLines = (items: PositionedItem[]): MeasuredLine[] =>
  groupIntoLines(items)
    .map((line) => ({ text: joinLine(line), layout: measureLine(line) }))
    .filter((line) => line.text !== "");

export const buildLineTexts = (items: PositionedItem[]): string[] =>
  buildLines(items).map((line) => line.text);

export const extractBlocks = async (bytes: Uint8Array): Promise<Block[]> => {
  const classification = await classifyPdf(bytes);
  if (REJECTED_VERDICTS.has(classification.verdict)) {
    throw new Error(classification.guidance);
  }
  const document = await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    stopAtErrors: true,
  }).promise;
  const blocks: Block[] = [];
  for (const report of classification.pages) {
    if (report.kind !== "TEXT") continue;
    const page = await document.getPage(report.page);
    const content = await page.getTextContent();
    const items: PositionedItem[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      items.push({
        str: item.str,
        x: item.transform[4],
        y: item.transform[5],
        width: item.width,
        height: item.height,
      });
    }
    buildLines(items).forEach(({ text: quote, layout }, index) => {
      blocks.push({
        id: `p${report.page}-l${index + 1}`,
        page: report.page,
        text: quote.normalize("NFC"),
        source: "text-layer",
        quote,
        layout,
      });
    });
  }
  return blocks;
};
