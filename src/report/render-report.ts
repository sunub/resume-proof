import type { EvidenceGrade } from "../shared/evidence/evidence-grade.ts";
import type { Verdict } from "../shared/verdict/verdict.ts";
import type { ReportInput, ReportItem } from "./types.ts";

const GRADE_LABELS: Record<EvidenceGrade, string> = {
  primary: "primary",
  study: "study",
  "design-proposal": "설계 제안",
};

const DISCLAIMER =
  "참고: 점수는 설정된 기준에 대한 일관성을 나타내며, 이력서의 실제 품질을 보증하지 않습니다.";

function oneDecimal(value: number): string {
  return value.toFixed(1);
}

function thresholdLine(input: ReportInput): string {
  const note =
    input.threshold !== input.defaultThreshold
      ? ` (기본값 ${oneDecimal(input.defaultThreshold)}에서 변경됨)`
      : " (기본값)";
  return `합격선: ${oneDecimal(input.threshold)}${note}`;
}

function percent(weight: number): string {
  return `${Math.round(weight * 100)}%`;
}

function itemRow(item: ReportItem): string {
  return `| ${item.id} | ${oneDecimal(item.score)} | ${percent(item.weight)} | ${GRADE_LABELS[item.evidenceGrade]} |`;
}

function exclusionLines(input: ReportInput): string[] {
  if (!input.excluded || input.excluded.length === 0) return [];
  const names = input.excluded
    .map((item) => `${item.id}(원래 가중치 ${percent(item.originalWeight)})`)
    .join(", ");
  return [`제외 항목: ${names} — 남은 항목의 가중치를 비례해 다시 나눔`];
}

function gateLine(gate: Verdict): string {
  return gate.passed
    ? `${gate.gate} 게이트: 통과`
    : `${gate.gate} 게이트: 불합격 (위반 ${gate.violations.length}건)`;
}

export function renderReport(input: ReportInput): string {
  const finalPassed = input.passed && input.gates.every((gate) => gate.passed);
  return [
    thresholdLine(input),
    "",
    "| 항목 | 점수 | 가중치 | 근거 등급 |",
    "| --- | --- | --- | --- |",
    ...input.items.map(itemRow),
    ...exclusionLines(input),
    "",
    `총점: ${oneDecimal(input.total)}`,
    ...input.gates.map(gateLine),
    `최종 판정: ${finalPassed ? "합격" : "불합격"}`,
    DISCLAIMER,
  ].join("\n");
}
