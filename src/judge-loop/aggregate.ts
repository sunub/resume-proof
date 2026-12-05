export type AggregateOptions = {
  uncertainDeviation: number;
};

export type AggregateResult = {
  median: number;
  deviation: number;
  uncertain: boolean;
};

export const normalizeFloat = (value: number): number =>
  value === 0 ? 0 : Number(value.toPrecision(12));

export const aggregateJudgeScores = (
  samples: readonly number[],
  options: AggregateOptions,
): AggregateResult => {
  if (samples.length === 0) {
    throw new Error("samples must not be empty");
  }
  if (samples.some((sample) => !Number.isFinite(sample))) {
    throw new Error("samples must contain only finite numbers");
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const rawMedian =
    sorted.length % 2 === 1
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  const median = normalizeFloat(rawMedian);
  const deviation = normalizeFloat(sorted[sorted.length - 1] - sorted[0]);
  const uncertain = deviation > options.uncertainDeviation;

  return { median, deviation, uncertain };
};
