// The game picker: subject chips, search and a card grid whose titles wrap instead of truncating.
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { filterGames, roundCount, SUBJECT_TINT, type GameCategory, type LearningGame } from "@/lib/learningGames";
import { fonts, radius, space, type, useColors } from "@/lib/theme";

export function GamePicker({ games, subjects, onPick, disabled }: {
  games: LearningGame[];
  subjects: GameCategory[];
  onPick: (game: LearningGame) => void;
  /** Students see the cards but the teacher chooses. */
  disabled?: boolean;
}) {
  const colors = useColors();
  const [subject, setSubject] = useState<GameCategory | "All">("All");
  const [query, setQuery] = useState("");
  const shown = useMemo(() => filterGames(games, subjects, subject, query), [games, subjects, subject, query]);
  const countFor = (s: GameCategory | "All") => filterGames(games, subjects, s, "").length;
  const chips: (GameCategory | "All")[] = ["All", ...subjects];

  return (
    <View style={{ gap: space.md }}>
      <TextInput value={query} onChangeText={setQuery} placeholder="Search games, e.g. plurals or sounds" placeholderTextColor={colors.muted}
        style={[styles.search, { backgroundColor: colors.mutedBg, color: colors.text }]} accessibilityLabel="Search games" />
      <View style={styles.chips}>
        {chips.map((s) => {
          const active = subject === s;
          return (
            <Pressable key={s} onPress={() => setSubject(s)} accessibilityRole="button" accessibilityState={{ selected: active }}
              style={[styles.chip, active ? { backgroundColor: colors.primary, borderColor: colors.primary } : { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.chipText, { color: active ? "#FFFFFF" : colors.text }]}>{s} · {countFor(s)}</Text>
            </Pressable>
          );
        })}
      </View>
      {shown.length === 0 ? (
        <Text style={[type.caption, { color: colors.muted, textAlign: "center", paddingVertical: space.xl }]}>No games match. Try another subject or search.</Text>
      ) : (
        <View style={styles.grid}>
          {shown.map((g) => {
            const tint = SUBJECT_TINT[g.category];
            return (
              <Pressable key={g.slug} onPress={() => onPick(g)} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${g.title}, ${g.category}`}
                style={({ pressed }) => [styles.card, { backgroundColor: colors.card, borderColor: colors.border }, disabled && { opacity: 0.6 }, pressed && { backgroundColor: colors.mutedBg }]}>
                <View style={[styles.tile, { backgroundColor: tint.bg }]}>
                  <Text style={{ fontSize: 26 }}>{g.content.rounds?.[0]?.emoji || (g.gameType === "abacus" ? "🧮" : "🎮")}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: tint.bg }]}><Text style={[styles.badgeText, { color: tint.ink }]}>{g.category}</Text></View>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>{g.title}</Text>
                <Text style={[type.caption, { color: colors.muted }]} numberOfLines={1}>{g.skill}</Text>
                <Text style={[type.caption, { color: colors.muted }]} numberOfLines={1}>{roundCount(g)} rounds · {g.ageLabel}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontFamily: fonts.semibold, fontSize: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  card: { width: "48.5%", borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: 4 },
  tile: { width: 48, height: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.5, textTransform: "uppercase" },
  title: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 19, minHeight: 38 },
});
