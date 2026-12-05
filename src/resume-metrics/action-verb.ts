const STEMS = "설계|구현|개발|개선|구축|도입|단축|절감|자동화|개편|전환|최적화|분석|해결|운영|리드|주도|달성|감소|증가|향상";
const CONJUGATIONS = "하|했|해|한|함|할|됨|되";
const NOUN_BOUNDARY = "$|\\s|[.,)\\]·]|및|을|를|으로|로|에서|에|과|와|/";

const ACTION_VERB = new RegExp(
  `(?:${STEMS})(?:(?:${CONJUGATIONS})|(?=${NOUN_BOUNDARY}))|(?:으로|로)\\s*(?:줄)\\s*(?:였)`,
);

export const hasActionVerb = (text: string): boolean => ACTION_VERB.test(text);
