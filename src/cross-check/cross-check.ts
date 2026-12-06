import { findDerivedMismatches } from "./derived.ts";
import { conflicts, findSupport, normalizePeriod, sameName } from "./match.ts";
import type {
  Contradiction,
  CrossCheckResult,
  Figure,
  Project,
  ProjectFigure,
  ScopeWarning,
} from "./types.ts";

type ProjectOutcome = {
  contradictions: Contradiction[];
  unsupported: ProjectFigure[];
  elaborated: ProjectFigure[];
  scopeWarnings: ScopeWarning[];
  supported: number;
};

const compareProject = (resume: Project, portfolio: Project): ProjectOutcome => {
  const contradictions: Contradiction[] = [];
  const unsupported: ProjectFigure[] = [];
  const scopeWarnings: ScopeWarning[] = [];
  const used = new Set<Figure>();
  let supported = 0;

  if (
    resume.period !== undefined &&
    portfolio.period !== undefined &&
    normalizePeriod(resume.period) !== normalizePeriod(portfolio.period)
  ) {
    contradictions.push({
      project: resume.name,
      field: "period",
      resume: resume.period,
      portfolio: portfolio.period,
    });
  }
  if (resume.team !== undefined && portfolio.team !== undefined && resume.team !== portfolio.team) {
    contradictions.push({
      project: resume.name,
      field: "team",
      resume: resume.team,
      portfolio: portfolio.team,
    });
  }

  for (const figure of resume.figures) {
    const match = findSupport(figure, portfolio.figures);
    if (match !== undefined) {
      used.add(match);
      supported += 1;
      if (match.owner === "shared" && figure.owner !== "shared") {
        scopeWarnings.push({ project: resume.name, resume: figure, portfolio: match });
      }
      continue;
    }
    const conflicting = portfolio.figures.find((candidate) => conflicts(figure, candidate));
    if (conflicting !== undefined) {
      used.add(conflicting);
      contradictions.push({
        project: resume.name,
        field: "figure",
        resume: figure,
        portfolio: conflicting,
      });
      continue;
    }
    unsupported.push({ project: resume.name, figure });
  }

  const elaborated = portfolio.figures
    .filter((figure) => !used.has(figure))
    .map((figure) => ({ project: resume.name, figure }));

  return { contradictions, unsupported, elaborated, scopeWarnings, supported };
};

export const crossCheck = (resume: Project[], portfolio: Project[]): CrossCheckResult => {
  const outcomes: ProjectOutcome[] = [];
  const missingProjects: string[] = [];
  const unmatchedFigures: ProjectFigure[] = [];

  for (const project of resume) {
    const counterpart = portfolio.find((candidate) => sameName(project, candidate));
    if (counterpart === undefined) {
      missingProjects.push(project.name);
      unmatchedFigures.push(...project.figures.map((figure) => ({ project: project.name, figure })));
      continue;
    }
    outcomes.push(compareProject(project, counterpart));
  }

  const contradictions = outcomes.flatMap((outcome) => outcome.contradictions);
  const derivedMismatches = [
    ...findDerivedMismatches("resume", resume),
    ...findDerivedMismatches("portfolio", portfolio),
  ];
  const supported = outcomes.reduce((sum, outcome) => sum + outcome.supported, 0);
  const total = resume.reduce((sum, project) => sum + project.figures.length, 0);

  return {
    passed: contradictions.length === 0 && derivedMismatches.length === 0,
    contradictions,
    derivedMismatches,
    unsupported: [...outcomes.flatMap((outcome) => outcome.unsupported), ...unmatchedFigures],
    elaborated: outcomes.flatMap((outcome) => outcome.elaborated),
    scopeWarnings: outcomes.flatMap((outcome) => outcome.scopeWarnings),
    missingProjects,
    coverage: { supported, total, ratio: total === 0 ? 0 : supported / total },
  };
};
