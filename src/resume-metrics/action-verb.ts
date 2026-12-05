import { buildVerbFormPattern } from "../shared/claim/verb-form.ts";

const STEMS = [
  "설계", "구현", "개발", "개선", "구축", "도입", "단축", "절감", "자동화", "개편", "전환", "최적화", "분석", "해결",
  "운영", "리드", "주도", "달성", "감소", "증가", "향상",
  "해소", "진단", "채택", "확정", "적용", "검증", "평가", "재설계", "교체", "도출", "확보", "확대", "축소", "재현",
  "특정", "복구", "방지", "통합", "제거",
];

const NATIVE_FORMS = [
  "높이", "높여", "높였", "높임", "줄이", "줄여", "줄였", "줄임",
  "낮추", "낮춰", "낮췄", "낮춤", "올리", "올려", "올렸", "올림",
];

const STEM_VERB_FORM = buildVerbFormPattern(STEMS);
const NATIVE_VERB_FORM = new RegExp(`(?<![가-힣])(?:${NATIVE_FORMS.join("|")})`);
const REDUCED_BY = /(?:으로|로)\s*(?:줄)\s*(?:였)/;

export const hasActionVerb = (text: string): boolean =>
  STEM_VERB_FORM.test(text) || NATIVE_VERB_FORM.test(text) || REDUCED_BY.test(text);
