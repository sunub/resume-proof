const CONJUGATIONS = "하|했|해|한|함|할|됨|되";
const NOUN_BOUNDARY = "$|\\s|[.,)\\]·]|및|을|를|으로|로|에서|에|과|와|/";

export const buildVerbFormPattern = (stems: readonly string[], flags = ""): RegExp =>
  new RegExp(`(${stems.join("|")})(?=${CONJUGATIONS}|${NOUN_BOUNDARY})`, flags);
