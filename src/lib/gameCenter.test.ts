import assert from "node:assert/strict";
import test from "node:test";

import { featuredGames, levelProgress } from "./gameCenter.ts";

test("level progress at the boundaries", () => {
  assert.deepEqual(levelProgress(0), { level: 1, intoLevel: 0, toNext: 100, percent: 0 });
  assert.deepEqual(levelProgress(99), { level: 1, intoLevel: 99, toNext: 1, percent: 99 });
  assert.deepEqual(levelProgress(100), { level: 2, intoLevel: 0, toNext: 100, percent: 0 });
  assert.deepEqual(levelProgress(250), { level: 3, intoLevel: 50, toNext: 50, percent: 50 });
});

test("level progress copes with bad input", () => {
  for (const bad of [-5, Number.NaN, Number.POSITIVE_INFINITY]) assert.equal(levelProgress(bad).level, 1);
  assert.equal(levelProgress(12.9).intoLevel, 12);
});

const g = (slug: string, category: string) => ({ slug, category });

test("featured games take one per subject first, then fill in order", () => {
  const games = [g("a1", "Phonics"), g("a2", "Phonics"), g("b1", "Grammar"), g("c1", "Abacus"), g("c2", "Abacus")];
  assert.deepEqual(featuredGames(games, 3).map((x) => x.slug), ["a1", "b1", "c1"]);
  assert.deepEqual(featuredGames(games, 5).map((x) => x.slug), ["a1", "b1", "c1", "a2", "c2"]);
});

test("featured games handle empty and short lists", () => {
  assert.deepEqual(featuredGames([], 4), []);
  assert.deepEqual(featuredGames([g("x", "Phonics")], 4).map((x) => x.slug), ["x"]);
});
