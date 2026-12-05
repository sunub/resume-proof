import type { Block } from "../shared/document/block.ts";
import type { JoinScorer } from "./join-scorer.ts";

const FULL_RATIO = 0.7;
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

const firstChar = (text: string): string => [...text][0] ?? "";
const lastChar = (text: string): string => [...text].at(-1) ?? "";

const continues = (previous: Block, lastLineLength: number, next: Block, maxLen: number): boolean =>
  previous.page === next.page &&
  lastLineLength >= FULL_RATIO * maxLen &&
  !SENTENCE_ENDINGS.some((ending) => previous.text.endsWith(ending)) &&
  !BULLET_START.test(next.text);

const joiner = (previous: Block, next: Block, score: JoinScorer): string => {
  if (!HANGUL.test(lastChar(previous.text)) || !HANGUL.test(firstChar(next.text))) return " ";
  const tail = previous.text.split(" ").at(-1) ?? "";
  const head = next.text.split(" ")[0] ?? "";
  const { spaced, merged } = score(tail, head);
  return merged > spaced ? "" : " ";
};

export const mergeBrokenLines = (blocks: Block[], score: JoinScorer): Block[] => {
  const maxLens = maxLengthByPage(blocks);
  const result: Block[] = [];
  let lastLineLength = 0;
  for (const block of blocks) {
    const previous = result.at(-1);
    if (previous && continues(previous, lastLineLength, block, maxLens.get(block.page) ?? 0)) {
      result[result.length - 1] = {
        ...previous,
        text: previous.text + joiner(previous, block, score) + block.text,
        quote: `${previous.quote}\n${block.quote}`,
      };
    } else {
      result.push({ ...block });
    }
    lastLineLength = length(block.text);
  }
  return result;
};
