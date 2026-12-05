export type CanonicalCheck =
  | { status: "ok" }
  | { status: "blocked"; reason: "unconfirmed" | "changed" };

import { fingerprint } from "./fingerprint.ts";

export function checkCanonical(
  current: string,
  confirmedFingerprint: string | undefined,
): CanonicalCheck {
  if (confirmedFingerprint === undefined) {
    return { status: "blocked", reason: "unconfirmed" };
  }
  if (fingerprint(current) !== confirmedFingerprint) {
    return { status: "blocked", reason: "changed" };
  }
  return { status: "ok" };
}
