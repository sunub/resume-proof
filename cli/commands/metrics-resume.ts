import { achievementBullets } from "../../src/resume-metrics/achievement-bullets.ts";
import { type Requirement, jobFit } from "../../src/resume-metrics/job-fit.ts";
import { problemSolvingEvidence } from "../../src/resume-metrics/problem-solving.ts";
import type { Block } from "../../src/shared/document/block.ts";
import { flagString, readJson, requirePositional } from "../io.ts";
import { parseWithValueFlags } from "./value-flags.ts";

type BlocksFile = Block[] | { blocks: Block[] };

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseWithValueFlags(args, ["requirements"]);
  const blocksFile = readJson<BlocksFile>(
    requirePositional(parsed, 0, "usage: metrics-resume <blocks.json> [--requirements <file>]"),
  );
  const blocks = Array.isArray(blocksFile) ? blocksFile : blocksFile.blocks;
  const requirementsPath = flagString(parsed, "requirements");
  return {
    achievement: achievementBullets(blocks),
    problemSolving: problemSolvingEvidence(blocks),
    jobFit: requirementsPath === undefined ? null : jobFit(blocks, readJson<Requirement[]>(requirementsPath)),
  };
};
