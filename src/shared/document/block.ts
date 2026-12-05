export type BlockSource = "text-layer" | "markdown";

export type BlockLayout = { left: number; right: number; height: number; heightSpread: number };

export type Block = {
  id: string;
  page: number;
  text: string;
  source: BlockSource;
  quote: string;
  layout?: BlockLayout;
};
