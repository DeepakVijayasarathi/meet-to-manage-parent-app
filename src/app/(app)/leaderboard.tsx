import Feather from "@expo/vector-icons/Feather";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { errorMessage } from "@/api/client";
import { getChildren, getXpLeaderboard, type XpLeaderboardEntry } from "@/api/parent";
import { Card, Chips, EmptyState, ErrorCard, Screen, Skeleton } from "@/components/ui";
import { fonts, radius, space, type, useColors } from "@/lib/theme";
import { useRequiredSession } from "@/state/session";

const MEDALS = ["🥇", "🥈", "🥉"];

/** All-time XP ranking: class stars at 10 XP each plus Learning Game XP. Names are shortened for privacy. */
export default function Leaderboard() {
  const colors = useColors();
  const session = useRequiredSession();
  const children = useQuery({ queryKey: ["children", session.token], queryFn: () => getChildren(session.token) });
  const family = (children.data ?? []).filter((c) => c.isActive);
  const [picked, setPicked] = useState<string | null>(null);
  const childId = picked && family.some((c) => c.id === picked) ? picked : family[0]?.id;
  const board = useQuery({
    queryKey: ["xp-leaderboard", session.token, childId],
    queryFn: () => getXpLeaderboard(session.token, childId),
    enabled: !!childId,
  });
  const data = board.data;
  const mineInList = !!data?.entries.some((e) => e.isMine);

  const row = (e: XpLeaderboardEntry) => (
    <View key={`${e.rank}-${e.displayName}`} style={[styles.row, { borderColor: e.isMine ? colors.primary : colors.border, backgroundColor: e.isMine ? colors.primarySoft : colors.card }]}>
      <Text style={styles.rank}>{e.rank <= 3 ? MEDALS[e.rank - 1] : `#${e.rank}`}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{e.displayName}{e.isMine ? " (you)" : ""}</Text>
        <Text style={[type.caption, { color: colors.muted }]}>Level {e.level} · {e.stars} ⭐ · {e.gameXp} game XP</Text>
      </View>
      <Text style={[styles.xp, { color: colors.primaryInk }]}>{e.xp} XP</Text>
    </View>
  );

  return (
    <Screen refreshing={board.isRefetching} onRefresh={() => board.refetch()}>
      {family.length > 1 && <Chips options={family.map((c) => ({ value: c.id, label: c.firstName }))} value={childId ?? ""} onChange={setPicked} />}
      {children.isPending || (board.isPending && !!childId) ? <View style={{ gap: space.sm }}><Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} /></View>
        : children.isError ? <ErrorCard message={errorMessage(children.error)} onRetry={() => children.refetch()} />
        : board.isError ? <ErrorCard message={errorMessage(board.error)} onRetry={() => board.refetch()} />
        : !data || data.entries.length === 0 ? <Card><EmptyState icon="award" title="No XP yet" description="Earn stars in class and play Learning Games to climb the board." /></Card>
        : (
          <View style={{ gap: space.sm }}>
            {data.entries.map(row)}
            {!mineInList && data.mine && (<><Feather name="more-vertical" size={16} color={colors.muted} style={{ alignSelf: "center" }} />{row(data.mine)}</>)}
            <Text style={[type.caption, { color: colors.muted, textAlign: "center", marginTop: space.sm }]}>
              XP = class stars × 10 + Learning Game XP. Level goes up every 100 XP.
            </Text>
          </View>
        )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 1, borderRadius: radius.lg, padding: space.md },
  rank: { width: 36, textAlign: "center", fontFamily: fonts.bold, fontSize: 18 },
  name: { fontFamily: fonts.bold, fontSize: 15 },
  xp: { fontFamily: fonts.bold, fontSize: 16 },
});
