const UNIT = "%|배|ms|초|분|시간|일|주|개월|년|명|건|회|개|원|곳|종|페이지|MB|GB|KB|TB";
const KOREAN_AMOUNT = "\\d[\\d,]*(?:\\.\\d+)?[천백]?(?:\\d+[천백]?)*[만억조](?:\\d[\\d,]*[천백]?(?:\\d+[천백]?)*[만억조]?)*";
const PLAIN_AMOUNT = "\\d[\\d,]*(?:\\.\\d+)?";

const PERIOD_PATTERN =
  /\d{4}\s*[.\-/]\s*\d{1,2}(?:[.\-/]\d{1,2}(?!\d))?(?!\d)|\d{4}\s*년\s*\d{1,2}\s*월(?:\s*\d{1,2}\s*일)?/g;
const NUMBER_PATTERN = new RegExp(`(?:${KOREAN_AMOUNT}|${PLAIN_AMOUNT})\\s?(?:${UNIT})?`, "g");
const SEPARATOR = /[.,]/;

const hasUnit = (value: string): boolean => new RegExp(`(?:${UNIT})$`).test(value);
const hasKoreanAmount = (value: string): boolean => /[천백만억조]/.test(value);

export const findPeriods = (text: string): string[] =>
  [...text.matchAll(PERIOD_PATTERN)].map((match) => match[0].trim());

export const findNumbers = (text: string): string[] => {
  const withoutPeriods = text.replace(PERIOD_PATTERN, " ");
  return [...withoutPeriods.matchAll(NUMBER_PATTERN)]
    .map((match) => match[0].trim().replace(/[.,]$/, ""))
    .filter((value) => hasUnit(value) || hasKoreanAmount(value) || SEPARATOR.test(value));
};
