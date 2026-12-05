# Task: judge score aggregation and loop controller (scenario 08)
ALLOW: src/judge-loop/ tests/scenarios/08-judge-aggregation.test.ts
SCENARIOS: 08-judge-aggregation

Implement `src/judge-loop/` (pure logic, NO network, NO LLM calls).
- `aggregateJudgeScores(samples: number[], options: { uncertainDeviation: number })` returns `{ median: number; deviation: number; uncertain: boolean }`. deviation is max(samples) - min(samples). `uncertain` is true when deviation > options.uncertainDeviation. Empty samples throws. A result flagged uncertain must not count toward passing.
- `runLoop(config, judge, revise)`: judge is an injected `(iteration: number) => Promise<number[]>` returning judge samples for the current draft; revise is an injected `(iteration: number, missing: string[]) => Promise<void>`. config: `{ threshold: number; maxIterations: number; stagnationDelta: number; uncertainDeviation: number; requiredMaterials?: () => string[] }`. Loop: aggregate each iteration; stop with status "passed" when median >= threshold and not uncertain; stop with "stagnated" when the median improved by <= stagnationDelta versus the previous iteration (from iteration 2); stop with "max-iterations" when maxIterations is reached. On "max-iterations" and "stagnated" return `missingMaterials` from `requiredMaterials()` (empty array if not provided). Return `{ status, iterations, finalMedian, missingMaterials }`.

## Tests
Make real, keep every title EXACTLY, no deletions/renames: tests/scenarios/08-judge-aggregation.test.ts. Use fake judge/revise functions. Add unit tests next to code in src/judge-loop/*.test.ts.
