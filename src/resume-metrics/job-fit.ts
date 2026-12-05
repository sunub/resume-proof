import type { Block } from "../shared/document/block.ts";

export type Requirement = { id: string; keywords: string[]; required: boolean };

export type JobFitItem = {
  id: string;
  required: boolean;
  covered: boolean;
  evidenceBlockIds: string[];
  matchedKeywords: string[];
};

export type JobFitReport = {
  items: JobFitItem[];
  requiredCoverage: number;
  overallCoverage: number;
  uncoveredRequiredIds: string[];
};

const compact = (text: string): string => text.normalize("NFC").replace(/\s+/g, "").toLowerCase();

const validate = (requirements: Requirement[]): void => {
  const seen = new Set<string>();
  for (const requirement of requirements) {
    if (requirement.keywords.length === 0) {
      throw new Error(`requirement ${requirement.id} has no keywords`);
    }
    if (seen.has(requirement.id)) {
      throw new Error(`duplicated requirement id ${requirement.id}`);
    }
    seen.add(requirement.id);
  }
};

const ratio = (covered: number, total: number): number => (total === 0 ? 1 : covered / total);

export const jobFit = (blocks: Block[], requirements: Requirement[]): JobFitReport => {
  validate(requirements);
  const compactBlocks = blocks.map((block) => ({ id: block.id, text: compact(block.text) }));
  const items = requirements.map((requirement): JobFitItem => {
    const keywords = requirement.keywords.map((keyword) => ({ keyword, text: compact(keyword) }));
    const evidenceBlockIds: string[] = [];
    const matched = new Set<string>();
    for (const block of compactBlocks) {
      const hits = keywords.filter(({ text }) => text.length > 0 && block.text.includes(text));
      if (hits.length === 0) continue;
      evidenceBlockIds.push(block.id);
      for (const hit of hits) matched.add(hit.keyword);
    }
    return {
      id: requirement.id,
      required: requirement.required,
      covered: evidenceBlockIds.length > 0,
      evidenceBlockIds,
      matchedKeywords: [...matched],
    };
  });
  const required = items.filter((item) => item.required);
  return {
    items,
    requiredCoverage: ratio(required.filter((item) => item.covered).length, required.length),
    overallCoverage: ratio(items.filter((item) => item.covered).length, items.length),
    uncoveredRequiredIds: required.filter((item) => !item.covered).map((item) => item.id),
  };
};
