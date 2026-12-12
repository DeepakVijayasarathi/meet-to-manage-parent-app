// Native port of the web classroom's WhiteboardActivity: the academy's drag & drop, tag & match
// and hotspot activities and the platform's Learning Games — opened over the board, following
// whatever the teacher picks (hub board ops "activity" / "activitySelection").
import Feather from "@expo/vector-icons/Feather";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";

import type { ApiActivityItem, ApiWhiteboardActivity } from "@/api/classroom";
import { GamePicker } from "@/components/games/GamePicker";
import { GamePlayer } from "@/components/games/GamePlayers";
import type { ActivitySelection } from "@/lib/board";
import { useLearningCatalog } from "@/lib/useLearningCatalog";
import { brand, fonts, radius, space, type, useColors } from "@/lib/theme";

type Source = "class" | "plugins";

/** An older teacher client may still send "h5p": that tab is gone, so it falls back to the class activities. */
function sourceOf(selection: ActivitySelection): Source {
  return (selection as { source?: string }).source === "plugins" ? "plugins" : "class";
}

export function WhiteboardActivity({ activities, selection, onClose, onComplete }: {
  activities: ApiWhiteboardActivity[];
  /** The teacher's pick, synced over the hub. `pluginId` carries the chosen game's slug. */
  selection: ActivitySelection;
  onClose: () => void;
  onComplete: () => void;
}) {
  const colors = useColors();
  const { games, subjects } = useLearningCatalog();
  const [source, setSource] = useState<Source>(sourceOf(selection));
  const [slug, setSlug] = useState<string | null>((selection as { pluginId?: string }).pluginId ?? null);
  const [activeId, setActiveId] = useState(activities[0]?.id);

  // Follow the teacher's choice after commit. Updating state while rendering
  // caused an avoidable second render and visible sheet jumps on slower phones.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSource(sourceOf(selection));
    setSlug((selection as { pluginId?: string }).pluginId ?? null);
  }, [selection]);
  const active = activities.find((a) => a.id === activeId) ?? activities[0];
  const game = slug ? games.find((g) => g.slug === slug) ?? null : null;

  return (
    <Animated.View entering={ZoomIn.duration(250)} style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.head}>
        <View style={[styles.sources, { backgroundColor: colors.mutedBg }]}>
          {(["class", "plugins"] as const).map((s) => (
            <Pressable key={s} onPress={() => { setSource(s); setSlug(null); }} accessibilityRole="tab" accessibilityState={{ selected: source === s }}
              style={[styles.source, source === s && { backgroundColor: colors.card }]}>
              <Text style={[styles.sourceText, { color: source === s ? colors.primaryInk : colors.muted }]}>
                {s === "class" ? "Activities" : `Learning Games (${games.length})`}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close activity"><Feather name="x" size={20} color={colors.muted} /></Pressable>
      </View>

      <ScrollView contentContainerStyle={{ flexGrow: 1, gap: space.md, paddingBottom: space.lg }} keyboardShouldPersistTaps="handled">
        {source === "class" && (
          <>
            {activities.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {activities.map((a) => (
                  <Pressable key={a.id} onPress={() => setActiveId(a.id)} accessibilityRole="button" accessibilityState={{ selected: active?.id === a.id }}
                    style={[styles.pill, active?.id === a.id ? { backgroundColor: brand.orange } : { backgroundColor: colors.mutedBg }]}>
                    <Text style={[styles.pillText, { color: active?.id === a.id ? "#FFFFFF" : colors.textSoft }]} numberOfLines={1}>{a.prompt}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {!active ? (
              <Empty icon="star" title="No activities yet" body="Your teacher hasn't set up any whiteboard activities for this class yet." />
            ) : active.mode === "DragDrop" ? (
              <DragDrop key={active.id} items={active.items} onComplete={onComplete} />
            ) : active.mode === "TagMatch" ? (
              <TagMatch key={active.id} items={active.items} onComplete={onComplete} />
            ) : (
              <Hotspot key={active.id} prompt={active.prompt} items={active.items} onComplete={onComplete} />
            )}
          </>
        )}

        {source === "plugins" && (game ? (
          <View style={{ gap: space.md }}>
            <Pressable onPress={() => setSlug(null)} style={styles.back} accessibilityRole="button">
              <Feather name="arrow-left" size={14} color={colors.primaryInk} />
              <Text style={[styles.pillText, { color: colors.primaryInk }]}>All games</Text>
            </Pressable>
            <Text style={[type.heading, { color: colors.text, textAlign: "center" }]}>{game.title}</Text>
            <GamePlayer key={game.slug} game={game} onFinish={onComplete} />
          </View>
        ) : (
          <>
            <View style={[styles.info, { backgroundColor: colors.primarySoft }]}>
              <Feather name="play-circle" size={16} color={colors.primaryInk} />
              <Text style={[type.caption, { color: colors.textSoft, flex: 1 }]}>Present a learning game. Your teacher picks one and it opens for everyone.</Text>
            </View>
            <GamePicker games={games} subjects={subjects} onPick={(g) => setSlug(g.slug)} />
          </>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

function Empty({ icon, title, body }: { icon: React.ComponentProps<typeof Feather>["name"]; title: string; body: string }) {
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.mutedBg }]}><Feather name={icon} size={22} color={colors.muted} /></View>
      <Text style={[type.heading, { color: colors.text, textAlign: "center" }]}>{title}</Text>
      <Text style={[type.caption, { color: colors.muted, textAlign: "center", maxWidth: 260 }]}>{body}</Text>
    </View>
  );
}

function Done({ message }: { message: string }) {
  const colors = useColors();
  return (
    <Animated.View entering={ZoomIn} style={styles.done} accessibilityLiveRegion="polite">
      <Text style={{ fontSize: 40 }}>🎉</Text>
      <Text style={[styles.doneText, { color: colors.success }]}>{message}</Text>
    </Animated.View>
  );
}

/** A short horizontal wiggle for a wrong answer. */
function useShake(): [string | null, (id: string) => void] {
  const [id, setId] = useState<string | null>(null);
  const shake = (next: string) => { setId(next); setTimeout(() => setId(null), 450); };
  return [id, shake];
}

function useOnceComplete(done: boolean, onComplete: () => void) {
  const fired = useRef(false);
  useEffect(() => {
    if (done && !fired.current) { fired.current = true; onComplete(); }
  }, [done, onComplete]);
}

type Rect = { x: number; y: number; w: number; h: number };

/** Drag a piece onto its match — or tap a piece, then tap its match (web offers both). */
function DragDrop({ items, onComplete }: { items: ApiActivityItem[]; onComplete: () => void }) {
  const colors = useColors();
  const [matched, setMatched] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [shakeId, shake] = useShake();
  const targets = useRef<Record<string, Rect>>({});
  const targetRefs = useRef<Record<string, ComponentRef<typeof View> | null>>({});
  // The dragged emoji is drawn inside this container, so screen coordinates are offset by its position.
  const box = useRef<ComponentRef<typeof View>>(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const startAt = useRef({ x: 0, y: 0 });
  const allDone = items.length > 0 && items.every((i) => matched[i.id]);
  useOnceComplete(allDone, onComplete);

  function measureTargets() {
    for (const [id, node] of Object.entries(targetRefs.current)) {
      node?.measureInWindow((x, y, w, h) => { targets.current[id] = { x, y, w, h }; });
    }
  }
  const hit = (px: number, py: number) =>
    Object.entries(targets.current).find(([, r]) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h)?.[0] ?? null;

  function attempt(itemId: string, targetId: string | null) {
    if (!targetId || matched[itemId]) return;
    if (targetId === itemId) setMatched((m) => ({ ...m, [itemId]: true }));
    else shake(itemId);
  }

  const pieceTouch = (id: string) => ({
    onStartShouldSetResponder: () => !matched[id],
    onMoveShouldSetResponder: () => !matched[id],
    onResponderGrant: (e: GestureResponderEvent) => {
      measureTargets();
      box.current?.measureInWindow((x, y) => setOrigin({ x, y }));
      startAt.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      setDrag({ id, x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
    },
    onResponderMove: (e: GestureResponderEvent) => {
      setDrag({ id, x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
      setOver(hit(e.nativeEvent.pageX, e.nativeEvent.pageY));
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      const target = hit(e.nativeEvent.pageX, e.nativeEvent.pageY);
      // Under ~10px of travel counts as a tap, which selects the piece (the tap-then-tap path).
      const moved = Math.hypot(e.nativeEvent.pageX - startAt.current.x, e.nativeEvent.pageY - startAt.current.y) > 10;
      if (target) attempt(id, target);
      else if (!moved) setSelected((s) => (s === id ? null : id)); // a tap selects
      setDrag(null);
      setOver(null);
    },
    onResponderTerminate: () => { setDrag(null); setOver(null); },
  });

  if (items.length === 0) return null;
  if (allDone) return <Done message="All matched — great job!" />;
  const dragged = items.find((i) => i.id === drag?.id);

  return (
    <View ref={box} style={{ gap: space.lg }}>
      <Text style={[styles.instruction, { color: colors.text }]}>🎯 Drag each piece to its match — or tap a piece, then tap its match</Text>
      <View style={styles.wrap}>
        {items.filter((i) => !matched[i.id]).map((item) => (
          <View key={item.id} {...pieceTouch(item.id)} accessible accessibilityRole="button" accessibilityLabel={`${item.emoji}, matches ${item.label}`}
            style={[styles.piece, { backgroundColor: colors.mutedBg }, selected === item.id && { borderColor: brand.orange, transform: [{ scale: 1.1 }] },
              shakeId === item.id && { borderColor: colors.danger }, drag?.id === item.id && { opacity: 0.3 }]}>
            <Text style={styles.emoji}>{item.emoji}</Text>
          </View>
        ))}
      </View>
      <View style={styles.wrap}>
        {items.map((item) => (
          <Pressable key={item.id} ref={(n) => { targetRefs.current[item.id] = n; }} onLayout={measureTargets}
            onPress={() => { if (selected) { attempt(selected, item.id); setSelected(null); } }} disabled={matched[item.id]}
            accessibilityRole="button" accessibilityLabel={`Match ${item.label}`}
            style={[styles.target, matched[item.id] ? { borderColor: colors.success, backgroundColor: colors.successSoft, borderStyle: "solid" }
              : over === item.id ? { borderColor: brand.orange, backgroundColor: colors.primarySoft } : { borderColor: colors.border }]}>
            <Text style={[styles.targetText, { color: matched[item.id] ? colors.success : colors.textSoft }]}>{matched[item.id] ? item.emoji : item.label}</Text>
          </Pressable>
        ))}
      </View>
      {dragged && drag && (
        <View pointerEvents="none" style={[styles.ghost, { left: 0, top: 0, transform: [{ translateX: drag.x - origin.x - 28 }, { translateY: drag.y - origin.y - 28 }] }]}>
          <Text style={{ fontSize: 40 }}>{dragged.emoji}</Text>
        </View>
      )}
    </View>
  );
}

function TagMatch({ items, onComplete }: { items: ApiActivityItem[]; onComplete: () => void }) {
  const colors = useColors();
  const [selected, setSelected] = useState<string | null>(null);
  const [paired, setPaired] = useState<Record<string, boolean>>({});
  const [shakeId, shake] = useShake();
  const allDone = items.length > 0 && items.every((i) => paired[i.id]);
  useOnceComplete(allDone, onComplete);
  if (items.length === 0) return null;
  if (allDone) return <Done message="Every pair tagged — brilliant!" />;
  return (
    <View style={{ gap: space.lg }}>
      <Text style={[styles.instruction, { color: colors.text }]}>🏷️ Tap a piece, then tap its matching pair</Text>
      <View style={styles.wrap}>
        {items.filter((i) => !paired[i.id]).map((item) => (
          <Pressable key={item.id} onPress={() => setSelected(item.id)} accessibilityRole="button" accessibilityState={{ selected: selected === item.id }}
            style={[styles.piece, { backgroundColor: colors.mutedBg }, selected === item.id && { borderColor: brand.orange, transform: [{ scale: 1.1 }] }]}>
            <Text style={styles.emoji}>{item.emoji}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.wrap}>
        {items.map((item) => (
          <Pressable key={item.id} disabled={paired[item.id]} accessibilityRole="button"
            onPress={() => {
              if (!selected) return;
              if (selected === item.id) { setPaired((p) => ({ ...p, [item.id]: true })); setSelected(null); } else shake(item.id);
            }}
            style={[styles.target, paired[item.id] ? { borderColor: colors.success, backgroundColor: colors.successSoft, borderStyle: "solid" }
              : shakeId === item.id ? { borderColor: colors.danger } : { borderColor: colors.border }]}>
            <Text style={[styles.targetText, { color: paired[item.id] ? colors.success : shakeId === item.id ? colors.danger : colors.textSoft }]}>{paired[item.id] ? item.emoji : item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Hotspot({ prompt, items, onComplete }: { prompt: string; items: ApiActivityItem[]; onComplete: () => void }) {
  const colors = useColors();
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [shakeId, shake] = useShake();
  const targets = items.filter((i) => i.isTarget);
  const allDone = targets.length > 0 && targets.every((t) => found[t.id]);
  useOnceComplete(allDone, onComplete);
  if (items.length === 0) return null;
  if (allDone) return <Done message="Found them all — amazing!" />;
  return (
    <View style={{ gap: space.lg }}>
      <Text style={[styles.instruction, { color: colors.text }]}>🔍 {prompt} ({targets.filter((t) => found[t.id]).length}/{targets.length} found)</Text>
      <View style={styles.wrap}>
        {items.map((spot) => (
          <Pressable key={spot.id} accessibilityRole="button" onPress={() => { if (found[spot.id]) return; if (spot.isTarget) setFound((f) => ({ ...f, [spot.id]: true })); else shake(spot.id); }}
            style={[styles.piece, { backgroundColor: found[spot.id] ? colors.successSoft : colors.mutedBg },
              found[spot.id] && { borderColor: colors.success }, shakeId === spot.id && { borderColor: colors.danger }]}>
            <Text style={styles.emoji}>{spot.emoji}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { ...StyleSheet.absoluteFill, borderRadius: radius.lg, borderWidth: 1, padding: space.md, gap: space.md, zIndex: 5 },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  sources: { flex: 1, flexDirection: "row", borderRadius: radius.pill, padding: 3 },
  source: { flex: 1, alignItems: "center", paddingVertical: 7, borderRadius: radius.pill },
  sourceText: { fontFamily: fonts.semibold, fontSize: 12 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7, maxWidth: 200 },
  pillText: { fontFamily: fonts.semibold, fontSize: 12 },
  back: { flexDirection: "row", alignItems: "center", gap: 4 },
  info: { flexDirection: "row", alignItems: "center", gap: space.sm, borderRadius: radius.md, padding: space.md },
  instruction: { fontFamily: fonts.semibold, fontSize: 14, textAlign: "center" },
  wrap: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.md },
  piece: { borderRadius: radius.md, padding: 10, borderWidth: 2, borderColor: "transparent" },
  emoji: { fontSize: 34, lineHeight: 40 },
  target: { minWidth: 58, height: 58, borderRadius: radius.md, borderWidth: 2, borderStyle: "dashed", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  targetText: { fontFamily: fonts.bold, fontSize: 18 },
  ghost: { position: "absolute" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: space.xl },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  done: { alignItems: "center", gap: space.sm, paddingVertical: space.xl },
  doneText: { fontFamily: fonts.bold, fontSize: 16, textAlign: "center" },
});
