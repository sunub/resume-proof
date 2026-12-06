import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Verdict } from "../../src/shared/verdict/verdict.ts";
import { UsageError } from "../io.ts";
import { run } from "./score.ts";

const RESUME_RUBRIC = ".claude/skills/resume-eval/rubric.json";
const PORTFOLIO_RUBRIC = ".claude/skills/portfolio-crosscheck/rubric.json";

const dir = mkdtempSync(join(tmpdir(), "score-"));

const writeJson = (name: string, value: unknown): string => {
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

const gate = (name: Verdict["gate"], passed: boolean): Verdict => ({
  gate: name,
  passed,
  violations: passed ? [] : [{ rule: "claim-unsupported", claim: { kind: "number", value: "1", normalized: "1", blockId: "b" } }],
});

const bothGatesPass = writeJson("gates-pass.json", [gate("fact", true), gate("consistency", true)]);
const factOnly = writeJson("gates-fact.json", [gate("fact", true)]);
const factFails = writeJson("gates-fact-fail.json", [gate("fact", false), gate("consistency", true)]);

const strongResume = {
  "achievement-ratio": 0.9,
  "quantified-metrics": 10,
  "job-fit-coverage": 0.97,
  "problem-solving-evidence": 5,
  "top-scan": 5,
  readability: 5,
};
const weakResume = {
  "achievement-ratio": 0.2,
  "quantified-metrics": 2,
  "job-fit-coverage": 0.5,
  "problem-solving-evidence": 1,
  "top-scan": 2,
  readability: 2,
};
const strongPortfolio = {
  "lcp-seconds": 1.0,
  cls: 0.01,
  "mobile-fit": 0,
  "small-target-ratio": 0,
  "ux-loop": 5,
  "persuasion-loop": 5,
  "cold-reader-loop": 5,
};
const weakPortfolio = {
  "lcp-seconds": 4.0,
  cls: 0.25,
  "mobile-fit": 1,
  "small-target-ratio": 0.3,
  "ux-loop": 2,
  "persuasion-loop": 2,
  "cold-reader-loop": 2,
};

type ScoreResult = {
  total: number;
  passed: boolean;
  thresholdChanged: boolean;
  gatesPassed: boolean;
  finalPassed: boolean;
  report: string;
};

const score = async (rubric: string, values: unknown, ...rest: string[]): Promise<ScoreResult> =>
  (await run([rubric, writeJson("values.json", values), ...rest])) as ScoreResult;

test("이력서 루브릭: 높은 값은 합격한다", async () => {
  const result = await score(RESUME_RUBRIC, strongResume, "--gates", bothGatesPass);
  assert.equal(result.passed, true);
  assert.equal(result.finalPassed, true);
  assert.equal(result.thresholdChanged, false);
  assert.match(result.report, /최종 판정: 합격/);
});

test("이력서 루브릭: 낮은 값은 총점에서 불합격한다", async () => {
  const result = await score(RESUME_RUBRIC, weakResume, "--gates", bothGatesPass);
  assert.equal(result.passed, false);
  assert.equal(result.finalPassed, false);
  assert.match(result.report, /최종 판정: 불합격/);
});

test("포트폴리오 루브릭: 높은 값은 합격한다", async () => {
  const result = await score(PORTFOLIO_RUBRIC, strongPortfolio, "--gates", bothGatesPass);
  assert.equal(result.passed, true);
  assert.equal(result.finalPassed, true);
});

test("포트폴리오 루브릭: 낮은 값은 총점에서 불합격한다", async () => {
  const result = await score(PORTFOLIO_RUBRIC, weakPortfolio, "--gates", bothGatesPass);
  assert.equal(result.passed, false);
  assert.equal(result.finalPassed, false);
});

test("게이트가 불합격이면 총점이 통과해도 finalPassed는 false다", async () => {
  const result = await score(RESUME_RUBRIC, strongResume, "--gates", factFails);
  assert.equal(result.passed, true);
  assert.equal(result.gatesPassed, false);
  assert.equal(result.finalPassed, false);
  assert.match(result.report, /최종 판정: 불합격/);
});

test("finalPassed는 리포트의 최종 판정 줄과 일치한다", async () => {
  const cases: [string, unknown, string][] = [
    [RESUME_RUBRIC, strongResume, bothGatesPass],
    [RESUME_RUBRIC, strongResume, factFails],
    [RESUME_RUBRIC, weakResume, bothGatesPass],
  ];
  for (const [rubric, values, gates] of cases) {
    const result = await score(rubric, values, "--gates", gates);
    assert.equal(result.report.includes("최종 판정: 합격"), result.finalPassed);
  }
});

test("--require-gates에 든 게이트가 파일에 없으면 거절된다", async () => {
  await assert.rejects(score(RESUME_RUBRIC, strongResume, "--gates", factOnly), /consistency/);
});

test("--require-gates fact면 fact만 있어도 통과한다", async () => {
  const result = await score(RESUME_RUBRIC, strongResume, "--gates", factOnly, "--require-gates", "fact");
  assert.equal(result.finalPassed, true);
});

test("--gates가 없으면 UsageError다", async () => {
  await assert.rejects(score(RESUME_RUBRIC, strongResume), UsageError);
});

test("--threshold 3.5는 thresholdChanged를 true로 하고 리포트에 알린다", async () => {
  const result = await score(RESUME_RUBRIC, strongResume, "--gates", bothGatesPass, "--threshold", "3.5");
  assert.equal(result.thresholdChanged, true);
  assert.match(result.report, /변경됨/);
});

test("rubric에 없는 항목 값은 거절된다", async () => {
  await assert.rejects(
    score(RESUME_RUBRIC, { ...strongResume, extra: 1 }, "--gates", bothGatesPass),
    /extra/,
  );
});

test("rubric 항목의 값이 빠지면 거절된다", async () => {
  const { readability: _omitted, ...rest } = strongResume;
  await assert.rejects(score(RESUME_RUBRIC, rest, "--gates", bothGatesPass), /readability/);
});

test("숫자가 아닌 값은 항목 이름과 함께 거절된다", async () => {
  await assert.rejects(
    score(RESUME_RUBRIC, { ...strongResume, readability: "high" }, "--gates", bothGatesPass),
    /readability/,
  );
});

test("--exclude job-fit-coverage는 다섯 값으로 채점하고 리포트에 제외 줄을 낸다", async () => {
  const { "job-fit-coverage": _omitted, ...fiveValues } = strongResume;
  const result = (await score(
    RESUME_RUBRIC,
    fiveValues,
    "--gates",
    bothGatesPass,
    "--exclude",
    "job-fit-coverage",
  )) as ScoreResult & { excluded: { id: string; originalWeight: number }[]; itemScores: Record<string, number> };
  assert.equal(result.finalPassed, true);
  assert.equal(Object.keys(result.itemScores).length, 5);
  assert.deepEqual(
    result.excluded.map((item) => item.id),
    ["job-fit-coverage"],
  );
  assert.match(result.report, /제외 항목: job-fit-coverage\(원래 가중치 \d+%\) — 남은 항목의 가중치를 비례해 다시 나눔/);
});

test("--exclude 항목 값이 values에 있어도 무시한다", async () => {
  const result = await score(RESUME_RUBRIC, strongResume, "--gates", bothGatesPass, "--exclude", "job-fit-coverage");
  assert.equal(result.finalPassed, true);
});

test("--exclude의 모르는 이름은 거절된다", async () => {
  await assert.rejects(score(RESUME_RUBRIC, strongResume, "--gates", bothGatesPass, "--exclude", "nope"), /nope/);
});

test("--exclude로 모든 항목을 빼면 거절된다", async () => {
  await assert.rejects(
    score(RESUME_RUBRIC, strongResume, "--gates", bothGatesPass, "--exclude", Object.keys(strongResume).join(",")),
    /every item/,
  );
});

test("--exclude를 써도 게이트는 여전히 필요하다", async () => {
  const { "job-fit-coverage": _omitted, ...fiveValues } = strongResume;
  await assert.rejects(
    score(RESUME_RUBRIC, fiveValues, "--gates", factOnly, "--exclude", "job-fit-coverage"),
    /consistency/,
  );
  await assert.rejects(score(RESUME_RUBRIC, fiveValues, "--exclude", "job-fit-coverage"), UsageError);
});

test("score는 main을 통해 JSON을 낸다", () => {
  const result = spawnSync(
    "node",
    ["cli/main.ts", "score", RESUME_RUBRIC, writeJson("smoke-values.json", strongResume), "--gates", bothGatesPass],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as ScoreResult).finalPassed, true);
});
