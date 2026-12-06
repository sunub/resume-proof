export type Owner = "self" | "shared";

export type Figure = {
  label: string;
  values: number[];
  unit?: string;
  percent?: number;
  owner?: Owner;
  source: string;
};

export type Project = {
  name: string;
  aliases?: string[];
  period?: string;
  team?: number;
  figures: Figure[];
};

export type Side = "resume" | "portfolio";

export type Contradiction =
  | { project: string; field: "figure"; resume: Figure; portfolio: Figure }
  | { project: string; field: "period"; resume: string; portfolio: string }
  | { project: string; field: "team"; resume: number; portfolio: number };

export type DerivedMismatch = {
  side: Side;
  project: string;
  figure: Figure;
  expectedPercent: number;
};

export type ProjectFigure = { project: string; figure: Figure };

export type ScopeWarning = { project: string; resume: Figure; portfolio: Figure };

export type CrossCheckResult = {
  passed: boolean;
  contradictions: Contradiction[];
  derivedMismatches: DerivedMismatch[];
  unsupported: ProjectFigure[];
  elaborated: ProjectFigure[];
  scopeWarnings: ScopeWarning[];
  missingProjects: string[];
  coverage: { supported: number; total: number; ratio: number };
};
