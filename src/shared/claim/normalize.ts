import type { ClaimKind } from "./claim.ts";

const UNIT_SCALE: Record<string, number> = {
  천: 1_000,
  백: 100,
  만: 10_000,
  억: 100_000_000,
  조: 1_000_000_000_000,
};

const SUFFIX_ALIAS: Record<string, string> = { 배: "x" };

const NUMBER_HEAD = /^(?:(?:\d[\d,]*(?:\.\d+)?[천백]?)+\s*[만억조]?)+/;
const NUMBER_SEGMENT = /((?:\d[\d,]*(?:\.\d+)?[천백]?)+)\s*([만억조]?)/g;
const NUMBER_PART = /(\d[\d,]*(?:\.\d+)?)([천백]?)/g;

const sumSegmentParts = (parts: string): number =>
  [...parts.matchAll(NUMBER_PART)].reduce(
    (sum, part) => sum + Number((part[1] ?? "").replaceAll(",", "")) * (UNIT_SCALE[part[2] ?? ""] ?? 1),
    0,
  );

const normalizeNumber = (value: string): string => {
  const text = value.trim();
  const head = NUMBER_HEAD.exec(text);
  if (!head) return text.replace(/\s+/g, "").toLowerCase();
  const amount = [...head[0].matchAll(NUMBER_SEGMENT)].reduce(
    (sum, segment) => sum + sumSegmentParts(segment[1] ?? "") * (UNIT_SCALE[segment[2] ?? ""] ?? 1),
    0,
  );
  const suffix = text.slice(head[0].length).trim();
  const scaled = Math.round(amount * 1e6) / 1e6;
  return `${scaled}${SUFFIX_ALIAS[suffix] ?? suffix.toLowerCase()}`;
};

const PERIOD_PATTERN = /^(\d{4})(?:\s*[.\-/년]\s*(\d{1,2})\s*월?(?:(?:\s*[.\-/]\s*|(?<=월)\s*)\d{1,2}\s*일?)?)?\s*년?$/;

const normalizePeriod = (value: string): string => {
  const text = value.trim();
  const match = PERIOD_PATTERN.exec(text);
  if (!match) return text;
  const year = match[1] ?? "";
  const month = match[2];
  return month ? `${year}-${month.padStart(2, "0")}` : year;
};

const COMPANY_NOISE = /\(주\)|㈜|주식회사/g;

const normalizeCompany = (value: string): string =>
  value.replace(COMPANY_NOISE, " ").replace(/\s+/g, " ").trim().toLowerCase();

const normalizeText = (value: string): string => value.trim().toLowerCase();

export const normalizeValue = (kind: ClaimKind, value: string): string => {
  switch (kind) {
    case "number":
      return normalizeNumber(value);
    case "period":
      return normalizePeriod(value);
    case "company":
      return normalizeCompany(value);
    case "role-verb":
    case "tech":
      return normalizeText(value);
  }
};
