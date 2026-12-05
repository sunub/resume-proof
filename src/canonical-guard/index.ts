export { fingerprint } from "./fingerprint.ts";
export { checkCanonical } from "./check-canonical.ts";
export type { CanonicalCheck } from "./check-canonical.ts";
export { proposeChange } from "./propose-change.ts";
export type {
  ChangeRequest,
  DiffLine,
  FactChange,
} from "./propose-change.ts";
export {
  loadConfirmedFingerprint,
  saveConfirmedFingerprint,
} from "./fingerprint-store.ts";
