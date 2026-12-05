export type DiffLine = { op: "add" | "remove"; line: string };
export type FactChange = {
  kind: "number" | "period";
  value: string;
  op: "add" | "remove";
};
export type ChangeRequest = {
  status: "pending";
  requiresUserConfirmation: true;
  diff: DiffLine[];
  factChanges: FactChange[];
};

const NUMBER_PATTERN = /\d[\d,.]*\s?(?:%|배|ms|s|명|건|만|천만|억|초)?/g;
const PERIOD_PATTERN = /\d{4}[.\-/]\s?\d{1,2}|\d{4}년\s?\d{1,2}월/g;

function diffLines(before: string[], after: string[]): DiffLine[] {
  const rows = before.length;
  const cols = after.length;
  const table: number[][] = Array.from({ length: rows + 1 }, () =>
    new Array<number>(cols + 1).fill(0),
  );
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      table[i][j] =
        before[i] === after[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (before[i] === after[j]) {
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      result.push({ op: "remove", line: before[i] });
      i++;
    } else {
      result.push({ op: "add", line: after[j] });
      j++;
    }
  }
  while (i < rows) result.push({ op: "remove", line: before[i++] });
  while (j < cols) result.push({ op: "add", line: after[j++] });
  return result;
}

function extractFacts(entry: DiffLine): FactChange[] {
  const numbers = (entry.line.match(NUMBER_PATTERN) ?? []).map((value) => ({
    kind: "number" as const,
    value: value.trim(),
    op: entry.op,
  }));
  const periods = (entry.line.match(PERIOD_PATTERN) ?? []).map((value) => ({
    kind: "period" as const,
    value: value.trim(),
    op: entry.op,
  }));
  return [...numbers, ...periods];
}

export function proposeChange(
  confirmed: string,
  proposed: string,
): ChangeRequest {
  const diff = diffLines(confirmed.split("\n"), proposed.split("\n"));
  return {
    status: "pending",
    requiresUserConfirmation: true,
    diff,
    factChanges: diff.flatMap(extractFacts),
  };
}
