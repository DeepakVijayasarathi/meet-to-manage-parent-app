import { test } from "node:test";
import assert from "node:assert/strict";
import { BUILT_IN_GAMES, filterGames, resolveCatalog, roundCount, GAME_CATEGORIES } from "./learningGames.ts";

test("built-in games are well formed", () => {
  assert.ok(BUILT_IN_GAMES.length >= 20);
  assert.equal(new Set(BUILT_IN_GAMES.map((g) => g.slug)).size, BUILT_IN_GAMES.length);
  for (const g of BUILT_IN_GAMES) {
    assert.ok(roundCount(g) > 0, g.slug);
    for (const r of g.content.rounds ?? []) assert.ok(r.choices.includes(r.answer), `${g.slug}: answer missing from choices`);
  }
});

test("subjects the plan excludes never show", () => {
  const list = filterGames(BUILT_IN_GAMES, ["Grammar"], "All", "");
  assert.ok(list.length > 0 && list.every((g) => g.category === "Grammar"));
  assert.equal(filterGames(BUILT_IN_GAMES, ["Grammar"], "Phonics", "").length, 0);
});

test("search matches title and skill", () => {
  assert.ok(filterGames(BUILT_IN_GAMES, GAME_CATEGORIES, "All", "plural").some((g) => g.slug === "plurals"));
});

test("platform catalogue replaces the starter set only when it has games", () => {
  assert.deepEqual(resolveCatalog(undefined).games, BUILT_IN_GAMES);
  assert.deepEqual(resolveCatalog({ subjects: ["Abacus"], games: [] }).games, BUILT_IN_GAMES);
  const one = { ...BUILT_IN_GAMES[0], slug: "x" };
  assert.deepEqual(resolveCatalog({ subjects: ["Abacus"], games: [one] }).games.map((g) => g.slug), ["x"]);
});
