import type { Block, BlockLayout } from "../shared/document/block.ts";
import type { JoinScorer } from "./join-scorer.ts";

const FULL_RATIO = 0.7;
const RIGHT_PERCENTILE = 0.9;
const RIGHT_TOLERANCE_HEIGHTS = 5;
const HEADING_SPREAD = 1;
const HEIGHT_DIFFERENCE = 1;
const SENTENCE_ENDINGS = [".", "!", "?", "。", "…"];
const BULLET_START = /^(?:[-•·▪○※*]|\d+[.)])/;
const HANGUL = /[가-힣]/;

const length = (text: string): number => [...text].length;

const maxLengthByPage = (blocks: Block[]): Map<number, number> => {
  const result = new Map<number, number>();
  for (const block of blocks) {
    result.set(block.page, Math.max(result.get(block.page) ?? 0, length(block.text)));
  }
  return result;
};

const nearestRank = (values: number[], percentile: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil(percentile * sorted.length));
  return sorted[rank - 1] ?? 0;
};

const pageRightByPage = (blocks: Block[]): Map<number, number> => {
  const rights = new Map<number, number[]>();
  for (const block of blocks) {
    if (!block.layout) continue;
    const list = rights.get(block.page) ?? [];
    list.push(block.layout.right);
    rights.set(block.page, list);
  }
  return new Map([...rights].map(([page, values]) => [page, nearestRank(values, RIGHT_PERCENTILE)]));
};

const firstChar = (text: string): string => [...text][0] ?? "";
const lastChar = (text: string): string => [...text].at(-1) ?? "";

const breaksAtText = (previous: Block, next: Block): boolean =>
  previous.page !== next.page ||
  SENTENCE_ENDINGS.some((ending) => previous.text.endsWith(ending)) ||
  BULLET_START.test(next.text);

const fullByGeometry = (previous: BlockLayout, next: BlockLayout, pageRight: number): boolean =>
  previous.right >= pageRight - RIGHT_TOLERANCE_HEIGHTS * previous.height &&
  previous.heightSpread < HEADING_SPREAD &&
  next.heightSpread < HEADING_SPREAD &&
  Math.abs(previous.height - next.height) < HEIGHT_DIFFERENCE;

const joiner = (previous: Block, next: Block, score: JoinScorer): string => {
  if (!HANGUL.test(lastChar(previous.text)) || !HANGUL.test(firstChar(next.text))) return " ";
  const tail = previous.text.split(" ").at(-1) ?? "";
  const head = next.text.split(" ")[0] ?? "";
  const { spaced, merged } = score(tail, head);
  return merged > spaced ? "" : " ";
};

const mergedLayout = (previous: BlockLayout | undefined, next: BlockLayout | undefined): BlockLayout | undefined =>
  previous && next ? { ...previous, right: next.right } : previous;

export const mergeBrokenLines = (blocks: Block[], score: JoinScorer): Block[] => {
  const maxLens = maxLengthByPage(blocks);
  const pageRights = pageRightByPage(blocks);
  const result: Block[] = [];
  let lastLineLength = 0;
  for (const block of blocks) {
    const previous = result.at(-1);
    const continues =
      previous !== undefined &&
      !breaksAtText(previous, block) &&
      (previous.layout && block.layout
        ? fullByGeometry(previous.layout, block.layout, pageRights.get(previous.page) ?? 0)
        : lastLineLength >= FULL_RATIO * (maxLens.get(block.page) ?? 0));
    if (previous && continues) {
      const layout = mergedLayout(previous.layout, block.layout);
      result[result.length - 1] = {
        ...previous,
        text: previous.text + joiner(previous, block, score) + block.text,
        quote: `${previous.quote}\n${block.quote}`,
        ...(layout ? { layout } : {}),
      };
    } else {
      result.push({ ...block });
    }
    lastLineLength = length(block.text);
  }
  return result;
};
