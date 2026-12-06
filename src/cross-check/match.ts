import type { Figure, Project } from "./types.ts";

const squash = (text: string): string =>
  text.normalize("NFC").toLowerCase().replace(/[\s·_\-.:,()]/g, "");

export const sameName = (a: Project, b: Project): boolean => {
  const namesOf = (project: Project) => [project.name, ...(project.aliases ?? [])].map(squash);
  const left = namesOf(a);
  return namesOf(b).some((name) => left.includes(name));
};

const sameUnit = (a: Figure, b: Figure): boolean => squash(a.unit ?? "") === squash(b.unit ?? "");

const sameValues = (a: Figure, b: Figure): boolean =>
  a.values.length === b.values.length && a.values.every((value, index) => value === b.values[index]);

const sameLabel = (a: Figure, b: Figure): boolean => squash(a.label) === squash(b.label);

const matchesChangeRate = (resume: Figure, portfolio: Figure): boolean =>
  resume.unit === "%" &&
  resume.values.length === 1 &&
  portfolio.percent !== undefined &&
  Math.abs(portfolio.percent) === resume.values[0];

const matchesValues = (resume: Figure, portfolio: Figure): boolean =>
  sameUnit(resume, portfolio) &&
  sameValues(resume, portfolio) &&
  (resume.values.length === 2 || sameLabel(resume, portfolio));

export const findSupport = (resume: Figure, candidates: Figure[]): Figure | undefined =>
  candidates.find((candidate) => matchesValues(resume, candidate)) ??
  candidates.find((candidate) => matchesChangeRate(resume, candidate));

export const conflicts = (resume: Figure, portfolio: Figure): boolean =>
  sameUnit(resume, portfolio) && sameLabel(resume, portfolio) && !sameValues(resume, portfolio);

export const normalizePeriod = squash;
