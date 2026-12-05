import { buildVerbFormPattern } from "../shared/claim/verb-form.ts";

const STEMS = ["설계", "구현", "개발", "개선", "구축", "도입", "단축", "절감", "자동화", "개편", "전환", "최적화", "분석", "해결", "운영", "리드", "주도", "달성", "감소", "증가", "향상"];

const STEM_VERB_FORM = buildVerbFormPattern(STEMS);
const REDUCED_BY = /(?:으로|로)\s*(?:줄)\s*(?:였)/;

export const hasActionVerb = (text: string): boolean => STEM_VERB_FORM.test(text) || REDUCED_BY.test(text);
