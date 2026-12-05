import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { run } from "./judge.ts";

const dir = mkdtempSync(join(tmpdir(), "judge-"));

const writeJson = (name: string, value: unknown): string => {
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

const judge = (history: number[][], ...rest: string[]): Promise<unknown> =>
  run([writeJson("history.json", history), ...rest]);

test("빈 history는 nextIteration 1로 continue한다", async () => {
  assert.deepEqual(await judge([]), { status: "continue", nextIteration: 1, lastMedian: null });
});

test("첫 반복이 합격선을 넘으면 passed다", async () => {
  assert.deepEqual(await judge([[4.5, 4.5, 4.5]]), {
    status: "passed",
    iterations: 1,
    finalMedian: 4.5,
    missingMaterials: [],
    uncertain: false,
  });
});

test("중앙값이 같은 두 반복이 합격선 아래면 stagnated다", async () => {
  const result = (await judge([[3, 3, 3], [3, 3, 3]], "--materials", writeJson("materials.json", ["포트폴리오 URL"]))) as {
    status: string;
    iterations: number;
    missingMaterials: string[];
  };
  assert.equal(result.status, "stagnated");
  assert.equal(result.iterations, 2);
  assert.deepEqual(result.missingMaterials, ["포트폴리오 URL"]);
});

test("history를 다 써도 합격선 아래면 continue와 다음 반복 번호를 낸다", async () => {
  assert.deepEqual(await judge([[2, 2, 2], [3, 3, 3]]), {
    status: "continue",
    nextIteration: 3,
    lastMedian: 3,
  });
});

test("표본 편차가 크면 uncertain이 드러난다", async () => {
  const result = (await judge([[4, 5, 4.5]], "--max-iterations", "1")) as { status: string; uncertain: boolean };
  assert.equal(result.status, "max-iterations");
  assert.equal(result.uncertain, true);
});

test("--threshold와 --max-iterations가 적용된다", async () => {
  const result = (await judge([[3, 3, 3]], "--threshold", "3")) as { status: string };
  assert.equal(result.status, "passed");
});

test("judge는 main을 통해 JSON을 낸다", () => {
  const result = spawnSync("node", ["cli/main.ts", "judge", writeJson("smoke-history.json", [[4.5, 4.5, 4.5]])], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0);
  assert.equal((JSON.parse(result.stdout) as { status: string }).status, "passed");
});
