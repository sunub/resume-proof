import { findNumbers } from "../shared/claim/find-values.ts";
import type { Block } from "../shared/document/block.ts";
import { hasActionVerb } from "./action-verb.ts";

export type AchievementReport = {
  bulletCount: number;
  achievementCount: number;
  ratio: number;
  quantifiedCount: number;
  achievementBlockIds: string[];
};

const MIN_BULLET_LENGTH = 10;

const isBullet = (block: Block): boolean =>
  [...block.text].length >= MIN_BULLET_LENGTH && hasActionVerb(block.text);

export const achievementBullets = (blocks: Block[]): AchievementReport => {
  const bullets = blocks.filter(isBullet);
  const achievements = bullets.filter(
    (block) => findNumbers(block.text).length > 0,
  );
  const quantifiedCount = bullets.reduce((sum, block) => sum + findNumbers(block.text).length, 0);
  return {
    bulletCount: bullets.length,
    achievementCount: achievements.length,
    ratio: bullets.length === 0 ? 0 : achievements.length / bullets.length,
    quantifiedCount,
    achievementBlockIds: achievements.map((block) => block.id),
  };
};
