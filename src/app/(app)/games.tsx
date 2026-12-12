import Feather from "@expo/vector-icons/Feather";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { errorMessage } from "@/api/client";
import { completeLearningGame, getChildren, type GameCompletionResult } from "@/api/parent";
import { GamePicker } from "@/components/games/GamePicker";
import { GamePlayer } from "@/components/games/GamePlayers";
import { Card, Chips, ErrorCard, Screen, Skeleton } from "@/components/ui";
import type { LearningGame } from "@/lib/learningGames";
import { useLearningCatalog } from "@/lib/useLearningCatalog";
import { radius, space, type, useColors } from "@/lib/theme";
import { useRequiredSession } from "@/state/session";

/** Learning Games for the family's children: finishing a game earns the active child XP on the leaderboard. */
export default function Games() {
  const colors = useColors();
  const session = useRequiredSession();
  const queryClient = useQueryClient();
  const { games, subjects, isLoading } = useLearningCatalog();
  const children = useQuery({ queryKey: ["children", session.token], queryFn: () => getChildren(session.token) });
  const family = (children.data ?? []).filter((c) => c.isActive);
  const [picked, setPicked] = useState<string | null>(null);
  const childId = picked && family.some((c) => c.id === picked) ? picked : family[0]?.id;
  const [chosen, setChosen] = useState<LearningGame | null>(null);
  // The Game Center links straight into a game with ?slug=...; that game opens until the child leaves it.
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const [left, setLeft] = useState<string | null>(null);
  const linked = slug && slug !== left ? games.find((g) => g.slug === slug) ?? null : null;
  const game = chosen ?? linked;
  const setGame = (g: LearningGame | null) => { setChosen(g); if (!g && slug) setLeft(slug); };
  const [round, setRound] = useState(0);
  const [reward, setReward] = useState<GameCompletionResult | "saving" | "failed" | null>(null);

  async function finish(correct: number, total: number) {
    if (!game || !childId) return;
    setReward("saving");
    try {
      const result = await completeLearningGame(session.token, childId, game.slug, game.title, correct, total);
      setReward(result);
      void queryClient.invalidateQueries({ queryKey: ["xp-leaderboard"] });
    } catch {
      setReward("failed");
    }
  }

  const footer = reward === null ? null : (
    <View style={[styles.reward, { backgroundColor: colors.primarySoft }]}>
      <Feather name="zap" size={16} color={colors.primaryInk} />
      <Text style={[type.label, { color: colors.primaryInk }]}>
        {reward === "saving" ? "Saving XP…"
          : reward === "failed" ? "Couldn't save XP — check your connection."
          : reward.dailyLimitReached ? `Daily XP limit reached · ${reward.totalXp} XP in total`
          : `+${reward.xpEarned} XP · ${reward.totalXp} XP in total`}
      </Text>
    </View>
  );

  return (
    <Screen>
      {family.length > 1 && <Chips options={family.map((c) => ({ value: c.id, label: c.firstName }))} value={childId ?? ""} onChange={(id) => { setPicked(id); setGame(null); }} />}
      {children.isError ? <ErrorCard message={errorMessage(children.error)} onRetry={() => children.refetch()} />
        : children.isPending || isLoading ? <View style={{ gap: space.md }}><Skeleton height={44} /><Skeleton height={120} /></View>
        : family.length === 0 ? <Card><Text style={[type.body, { color: colors.muted }]}>Games appear once a child is enrolled.</Text></Card>
        : game ? (
          <View style={{ gap: space.md }}>
            <Pressable onPress={() => { setGame(null); setReward(null); }} style={styles.back} accessibilityRole="button">
              <Feather name="arrow-left" size={14} color={colors.primaryInk} /><Text style={[type.label, { color: colors.primaryInk }]}>All games</Text>
            </Pressable>
            <Text style={[type.heading, { color: colors.text, textAlign: "center" }]}>{game.title}</Text>
            <GamePlayer key={`${game.slug}-${round}`} game={game} onFinish={finish} footer={footer}
              onAgain={() => { setReward(null); setRound((r) => r + 1); }} />
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Feather name="zap" size={20} color={colors.primary} />
              <Text style={[type.caption, { color: colors.textSoft, flex: 1 }]}>
                Play a game to earn XP. Right first time scores 5 XP an answer, plus 10 for a perfect round.
              </Text>
            </Card>
            <GamePicker games={games} subjects={subjects} onPick={(g) => { setReward(null); setGame(g); }} />
          </View>
        )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: "row", alignItems: "center", gap: 4 },
  reward: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, marginTop: 4 },
});
