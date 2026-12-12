import Feather from "@expo/vector-icons/Feather";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { errorMessage } from "@/api/client";
import { getChildren, getXpLeaderboard, type XpLeaderboardEntry } from "@/api/parent";
import { Card, Chips, ErrorCard, Screen, SectionHeader, Skeleton } from "@/components/ui";
import { featuredGames, levelProgress } from "@/lib/gameCenter";
import { roundCount, SUBJECT_TINT } from "@/lib/learningGames";
import { fonts, radius, space, type, useColors } from "@/lib/theme";
import { useLearningCatalog } from "@/lib/useLearningCatalog";
import { useRequiredSession } from "@/state/session";

const MEDALS = ["🥇", "🥈", "🥉"];

/** One place for the games side of the academy: the child's level and rank, games to play now and the top of the board. */
export default function GameCenter() {
  const colors = useColors();
  const session = useRequiredSession();
  const { games, isLoading } = useLearningCatalog();
  const children = useQuery({ queryKey: ["children", session.token], queryFn: () => getChildren(session.token) });
  const family = (children.data ?? []).filter((c) => c.isActive);
  const [picked, setPicked] = useState<string | null>(null);
  const child = family.find((c) => c.id === picked) ?? family[0];
  const board = useQuery({
    queryKey: ["xp-leaderboard", session.token, child?.id],
    queryFn: () => getXpLeaderboard(session.token, child?.id, 20),
    enabled: !!child,
  });
  const mine: XpLeaderboardEntry | null = board.data?.mine ?? board.data?.entries.find((e) => e.isMine) ?? null;
  const progress = levelProgress(mine?.xp ?? 0);
  const podium = board.data?.entries.slice(0, 3) ?? [];
  const featured = featuredGames(games, 4);
  const play = (slug?: string) => router.push((slug ? `/games?slug=${encodeURIComponent(slug)}` : "/games") as Href);

  return (
    <Screen refreshing={board.isRefetching} onRefresh={() => { void board.refetch(); }}>
      {family.length > 1 && <Chips options={family.map((c) => ({ value: c.id, label: c.firstName }))} value={child?.id ?? ""} onChange={setPicked} />}
      {children.isError ? <ErrorCard message={errorMessage(children.error)} onRetry={() => children.refetch()} />
        : children.isPending ? <View style={{ gap: space.md }}><Skeleton height={170} /><Skeleton height={120} /></View>
        : !child ? <Card><Text style={[type.body, { color: colors.muted }]}>The Game Center opens once a child is enrolled.</Text></Card>
        : (
          <View style={{ gap: space.lg }}>
            <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <Text style={styles.overline}>{`${child.firstName.toUpperCase()}'S GAME CENTER`}</Text>
              <View style={styles.heroRow}>
                <View>
                  <Text style={styles.big}>Level {progress.level}</Text>
                  <Text style={styles.heroSub}>{mine ? `${mine.xp} XP · rank #${mine.rank}` : board.isPending ? "Loading…" : "Play a game to get on the board"}</Text>
                </View>
                <View style={styles.zap}><Feather name="zap" size={26} color="#FFFFFF" /></View>
              </View>
              <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress.percent) }}>
                <View style={[styles.fill, { width: `${Math.max(progress.percent, 3)}%` }]} />
              </View>
              <Text style={styles.heroSub}>{progress.toNext} XP to level {progress.level + 1}</Text>
              <Pressable onPress={() => play()} accessibilityRole="button" style={styles.cta}>
                <Feather name="play-circle" size={18} color={colors.primaryInk} />
                <Text style={[styles.ctaText, { color: colors.primaryInk }]}>Play games</Text>
              </Pressable>
            </LinearGradient>

            <View style={{ gap: space.sm }}>
              <SectionHeader title="Play now" caption="Right first time earns 5 XP an answer, plus 10 for a perfect round." />
              {isLoading ? <Skeleton height={96} /> : featured.length === 0 ? (
                <Card><Text style={[type.caption, { color: colors.muted }]}>No games are switched on for this academy yet.</Text></Card>
              ) : (
                <View style={styles.grid}>
                  {featured.map((g) => {
                    const tint = SUBJECT_TINT[g.category];
                    return (
                      <Pressable key={g.slug} onPress={() => play(g.slug)} accessibilityRole="button" accessibilityLabel={`Play ${g.title}`}
                        style={({ pressed }) => [styles.card, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { backgroundColor: colors.mutedBg }]}>
                        <View style={[styles.tile, { backgroundColor: tint.bg }]}>
                          <Text style={{ fontSize: 24 }}>{g.content.rounds?.[0]?.emoji || (g.gameType === "abacus" ? "🧮" : "🎮")}</Text>
                        </View>
                        <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>{g.title}</Text>
                        <Text style={[type.caption, { color: tint.ink }]} numberOfLines={1}>{g.category} · {roundCount(g)} rounds</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              <Pressable onPress={() => play()} accessibilityRole="button" style={styles.link}>
                <Text style={[type.label, { color: colors.primaryInk }]}>See all games</Text><Feather name="chevron-right" size={14} color={colors.primaryInk} />
              </Pressable>
            </View>

            <View style={{ gap: space.sm }}>
              <SectionHeader title="Leaderboard" caption="All-time XP across the academy." />
              {board.isError ? <ErrorCard message={errorMessage(board.error)} onRetry={() => board.refetch()} />
                : board.isPending ? <Skeleton height={150} />
                : podium.length === 0 ? <Card><Text style={[type.caption, { color: colors.muted }]}>No XP yet. Earn stars in class and play games to start the board.</Text></Card>
                : (
                  <Card padded={false}>
                    {podium.map((e, i) => (
                      <View key={`${e.rank}-${e.displayName}`} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border }, e.isMine && { backgroundColor: colors.primarySoft }]}>
                        <Text style={styles.medal}>{MEDALS[e.rank - 1] ?? `#${e.rank}`}</Text>
                        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{e.displayName}{e.isMine ? " (you)" : ""}</Text>
                        <Text style={[styles.xp, { color: colors.primaryInk }]}>{e.xp} XP</Text>
                      </View>
                    ))}
                  </Card>
                )}
              <Pressable onPress={() => router.push("/leaderboard" as Href)} accessibilityRole="button" style={styles.link}>
                <Text style={[type.label, { color: colors.primaryInk }]}>Full leaderboard</Text><Feather name="chevron-right" size={14} color={colors.primaryInk} />
              </Pressable>
            </View>
          </View>
        )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: "rgba(255,255,255,0.85)" },
  heroRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  big: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -0.8, color: "#FFFFFF" },
  heroSub: { fontFamily: fonts.medium, fontSize: 13, color: "rgba(255,255,255,0.9)" },
  zap: { width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center" },
  track: { height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.28)", overflow: "hidden" },
  fill: { height: 10, borderRadius: 5, backgroundColor: "#FFFFFF" },
  cta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: radius.pill, backgroundColor: "#FFFFFF", marginTop: 4 },
  ctaText: { fontFamily: fonts.bold, fontSize: 15 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  card: { flexBasis: "47%", flexGrow: 1, borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: 6 },
  tile: { width: 46, height: 46, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 14, minHeight: 36 },
  link: { flexDirection: "row", alignItems: "center", alignSelf: "flex-end", gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14 },
  medal: { fontSize: 22, width: 34 },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 15 },
  xp: { fontFamily: fonts.bold, fontSize: 14 },
});
