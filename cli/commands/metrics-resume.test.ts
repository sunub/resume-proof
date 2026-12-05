import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { AchievementReport } from "../../src/resume-metrics/achievement-bullets.ts";
import type { JobFitReport } from "../../src/resume-metrics/job-fit.ts";
import type { ProblemSolvingProxyReport } from "../../src/resume-metrics/problem-solving.ts";
import type { Block } from "../../src/shared/document/block.ts";
import { run } from "./metrics-resume.ts";

type MetricsResult = {
  achievement: AchievementReport;
  problemSolving: ProblemSolvingProxyReport;
  jobFit: JobFitReport | null;
};

const truth = JSON.parse(readFileSync("golden/pdf/g01-resume-row-pair.truth.json", "utf8")) as {
  pairs: { bullets: string[] }[];
};

const bulletTexts = truth.pairs.flatMap((pair) => pair.bullets);

const fakeBlocks = (): Block[] =>
  bulletTexts.map((text, index) => ({ id: `b${index}`, text }) as Block);

const writeTemp = (name: string, value: unknown): string => {
  const path = join(mkdtempSync(join(tmpdir(), "metrics-resume-")), name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

test("정답 bullet 5개는 모두 성과 bullet이고 jobFit은 null이다", async () => {
  const result = (await run([writeTemp("blocks.json", fakeBlocks())])) as MetricsResult;
  assert.equal(result.achievement.bulletCount, 5);
  assert.equal(result.achievement.ratio, 1);
  assert.equal(result.jobFit, null);
});

test("래핑된 blocks 파일과 requirements로 covered와 uncovered를 구분한다", async () => {
  const blocks = writeTemp("blocks.json", { blocks: fakeBlocks() });
  const requirements = writeTemp("requirements.json", [
    { id: "rag", keywords: ["RAG"], required: true },
    { id: "k8s", keywords: ["Kubernetes"], required: true },
  ]);
  const result = (await run([blocks, "--requirements", requirements])) as MetricsResult;
  const items = result.jobFit?.items ?? [];
  assert.equal(items.find((item) => item.id === "rag")?.covered, true);
  assert.equal(items.find((item) => item.id === "k8s")?.covered, false);
  assert.deepEqual(result.jobFit?.uncoveredRequiredIds, ["k8s"]);
});

test("metrics-resume은 main을 통해 JSON을 낸다", () => {
  const result = spawnSync("node", ["cli/main.ts", "metrics-resume", writeTemp("blocks.json", fakeBlocks())], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as MetricsResult).achievement.bulletCount, 5);
});
