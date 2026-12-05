export type ClaimKind = "number" | "period" | "company" | "role-verb" | "tech";

export type Claim = {
  kind: ClaimKind;
  value: string;
  normalized: string;
  blockId: string;
};
