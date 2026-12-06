import { crossCheck } from "../../src/cross-check/index.ts";
import type { Project } from "../../src/cross-check/index.ts";
import { parseCommandArgs, readJson, requirePositional } from "../io.ts";

type ProjectsFile = Project[] | { projects: Project[] };

const unwrapProjects = (value: ProjectsFile): Project[] =>
  Array.isArray(value) ? value : value.projects;

export const run = async (args: string[]): Promise<unknown> => {
  const parsed = parseCommandArgs(args);
  const usage = "usage: cross-check <resume-projects.json> <portfolio-projects.json>";
  const resume = unwrapProjects(readJson<ProjectsFile>(requirePositional(parsed, 0, usage)));
  const portfolio = unwrapProjects(readJson<ProjectsFile>(requirePositional(parsed, 1, usage)));
  return crossCheck(resume, portfolio);
};
