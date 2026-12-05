import type { ItemConfig, ScoringConfig } from "./types.ts";

export type ExcludedItem = { id: string; originalWeight: number };

export const excludeItems = (
  config: ScoringConfig,
  names: string[],
): { config: ScoringConfig; excluded: ExcludedItem[] } => {
  const seen = new Set<string>();
  for (const name of names) {
    if (!(name in config.items)) throw new Error(`cannot exclude unknown item "${name}"`);
    if (seen.has(name)) throw new Error(`item "${name}" is excluded more than once`);
    seen.add(name);
  }
  const remaining = Object.entries(config.items).filter(([id]) => !seen.has(id));
  if (remaining.length === 0) throw new Error("cannot exclude every item");
  const sum = remaining.reduce((acc, [, item]) => acc + item.weight, 0);
  const items: Record<string, ItemConfig> = Object.fromEntries(
    remaining.map(([id, item]) => [id, { ...item, weight: item.weight / sum }]),
  );
  const excluded = names.map((id) => ({ id, originalWeight: config.items[id]?.weight ?? 0 }));
  return { config: { ...config, items }, excluded };
};
