/** Level maths shared with the server: level = 1 + XP / 100, so every 100 XP is a new level. */
export const XP_PER_LEVEL = 100;

export interface LevelProgress { level: number; intoLevel: number; toNext: number; percent: number }

export function levelProgress(xp: number): LevelProgress {
  const safe = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
  const intoLevel = safe % XP_PER_LEVEL;
  return { level: 1 + Math.floor(safe / XP_PER_LEVEL), intoLevel, toNext: XP_PER_LEVEL - intoLevel, percent: (intoLevel / XP_PER_LEVEL) * 100 };
}

/** A few games to feature on the Game Center: one per subject first, then fill up in catalogue order. */
export function featuredGames<T extends { slug: string; category: string }>(games: T[], count = 4): T[] {
  const picked: T[] = [];
  const seen = new Set<string>();
  for (const g of games) {
    if (picked.length >= count) break;
    if (!seen.has(g.category)) { seen.add(g.category); picked.push(g); }
  }
  for (const g of games) {
    if (picked.length >= count) break;
    if (!picked.includes(g)) picked.push(g);
  }
  return picked;
}
