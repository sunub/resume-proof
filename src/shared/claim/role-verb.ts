import { normalizeValue } from "./normalize.ts";

const STRENGTH_BY_VERB: Record<string, number> = {
  참여: 1,
  지원: 1,
  보조: 1,
  기여: 2,
  구현: 2,
  개발: 2,
  개선: 2,
  수행: 2,
  주도: 3,
  설계: 3,
  리드: 3,
  총괄: 3,
};

export const ROLE_VERB_STEMS: string[] = Object.keys(STRENGTH_BY_VERB);

export const roleVerbStrength = (value: string): number | undefined => {
  const key = normalizeValue("role-verb", value);
  return Object.hasOwn(STRENGTH_BY_VERB, key) ? STRENGTH_BY_VERB[key] : undefined;
};
