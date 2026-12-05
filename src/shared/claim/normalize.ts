import type { ClaimKind } from "./claim.ts";

const UNIT_SCALE: Record<string, number> = {
  천: 1_000,
  백: 100,
  만: 10_000,
  억: 100_000_000,
  조: 1_000_000_000_000,
};

const SUFFIX_ALIAS: Record<string, string> = { 배: "x" };

const NUMBER_PATTERN = /^([\d][\d,]*(?:\.\d+)?)\s*([천백만억조]*)\s*(.*)$/;

const normalizeNumber = (value: string): string => {
  const text = value.trim();
  const match = NUMBER_PATTERN.exec(text);
  if (!match) return text.replace(/\s+/g, "").toLowerCase();
  const amount = Number((match[1] ?? "").replaceAll(",", ""));
  const scale = [...(match[2] ?? "")].reduce((product, unit) => product * (UNIT_SCALE[unit] ?? 1), 1);
  const suffix = (match[3] ?? "").trim();
  const scaled = Math.round(amount * scale * 1e6) / 1e6;
  return `${scaled}${SUFFIX_ALIAS[suffix] ?? suffix.toLowerCase()}`;
};

const PERIOD_PATTERN = /^(\d{4})(?:\s*[.\-/년]\s*(\d{1,2})\s*월?)?\s*년?$/;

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
