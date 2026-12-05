import { createInterface } from "node:readline";

const REPORTED_STATES = new Set(["done", "blocked", "error"]);
const watched = new Set(process.argv.slice(2));

type StatusRecord = { state?: string; kind?: string; msg?: string };

type RexEvent = {
  payload?: {
    event?: {
      payload?: {
        block_id?: string;
        name?: string;
        payload?: { record?: StatusRecord };
      };
    };
  };
};

const parse = (line: string): RexEvent | undefined => {
  try {
    return JSON.parse(line) as RexEvent;
  } catch {
    return undefined;
  }
};

for await (const line of createInterface({ input: process.stdin })) {
  const inner = parse(line)?.payload?.event?.payload;
  const record = inner?.payload?.record;
  if (inner?.name !== "program_status_changed" || !inner.block_id || !record?.state) continue;
  if (watched.size > 0 && !watched.has(inner.block_id)) continue;
  if (!REPORTED_STATES.has(record.state)) continue;
  console.log(`${inner.block_id} ${record.state} ${record.kind ?? "-"} ${record.msg ?? ""}`.trim());
}
