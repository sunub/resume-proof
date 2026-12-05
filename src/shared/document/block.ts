export type BlockSource = "text-layer" | "markdown";

export type Block = {
  id: string;
  page: number;
  text: string;
  source: BlockSource;
  quote: string;
};
