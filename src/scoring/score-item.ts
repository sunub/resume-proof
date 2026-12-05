import type { Anchors } from "./types.ts";

export const isValidAnchors = ({ excellent, pass, poor }: Anchors): boolean =>
  [excellent, pass, poor].every(Number.isFinite) &&
  ((excellent < pass && pass < poor) || (excellent > pass && pass > poor));

export const assertValidAnchors = (anchors: Anchors, label = "anchors"): void => {
  if (!isValidAnchors(anchors)) {
    throw new Error(
      `${label}: anchors must be strictly monotone (excellent < pass < poor or excellent > pass > poor), got ${JSON.stringify(anchors)}`,
    );
  }
};

export const scoreItem = (value: number, anchors: Anchors): number => {
  assertValidAnchors(anchors);
  const direction = anchors.excellent < anchors.pass ? -1 : 1;
  const goodness = direction * value;
  const excellent = direction * anchors.excellent;
  const pass = direction * anchors.pass;
  const poor = direction * anchors.poor;
  if (goodness >= excellent) return 5;
  if (goodness >= pass) return 4 + (goodness - pass) / (excellent - pass);
  const span = pass - poor;
  if (goodness >= poor) return 2 + (2 * (goodness - poor)) / span;
  return Math.max(0, 2 - (2 * (poor - goodness)) / span);
};
