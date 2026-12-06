import type { DerivedMismatch, Figure, Project, Side } from "./types.ts";

const decimalPlaces = (value: number): number => String(value).split(".")[1]?.length ?? 0;

const expectedPercent = (figure: Figure): number | undefined => {
  const [before, after] = figure.values;
  if (figure.values.length !== 2 || before === undefined || after === undefined || before === 0) {
    return undefined;
  }
  return ((after - before) / before) * 100;
};

const disagrees = (figure: Figure): number | undefined => {
  const expected = expectedPercent(figure);
  if (expected === undefined || figure.percent === undefined) return undefined;
  const tolerance = 0.5 * 10 ** -decimalPlaces(figure.percent);
  return Math.abs(Math.abs(expected) - Math.abs(figure.percent)) > tolerance ? expected : undefined;
};

export const findDerivedMismatches = (side: Side, projects: Project[]): DerivedMismatch[] =>
  projects.flatMap((project) =>
    project.figures.flatMap((figure) => {
      const expected = disagrees(figure);
      return expected === undefined
        ? []
        : [{ side, project: project.name, figure, expectedPercent: expected }];
    }),
  );
