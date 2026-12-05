import { findNumbers } from "../shared/claim/find-values.ts";
import type { Block } from "../shared/document/block.ts";
import { hasActionVerb } from "./action-verb.ts";

export type ProblemSolvingProxyReport = {
  evidenceBlockIds: string[];
  count: number;
};

const PROBLEM_MARKER = /문제|원인|장애|병목|이슈|오류|지연|불편|한계|비용|누락|중복|실패/;

export const problemSolvingEvidence = (blocks: Block[]): ProblemSolvingProxyReport => {
  const evidenceBlockIds = blocks
    .filter(
      (block) =>
        PROBLEM_MARKER.test(block.text) &&
        findNumbers(block.text).length > 0 &&
        hasActionVerb(block.text),
    )
    .map((block) => block.id);
  return { evidenceBlockIds, count: evidenceBlockIds.length };
};
