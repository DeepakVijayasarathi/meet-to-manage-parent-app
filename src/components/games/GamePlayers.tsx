// Plays one catalogue game natively: choice rounds or the abacus bead game, scored on first tries.
import Feather from "@expo/vector-icons/Feather";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";

import type { LearningGame } from "@/lib/learningGames";
import { say } from "@/lib/speech";
import { brand, fonts, radius, space, useColors } from "@/lib/theme";

export function GamePlayer({ game, onFinish, footer, onAgain }: {
  game: LearningGame;
  /** Fires once when the last round is done, with first-try correct answers and the number of rounds. */
  onFinish?: (correct: number, total: number) => void;
  /** Shown under the score (for example the XP earned). */
  footer?: ReactNode;
  onAgain?: () => void;
}) {
  return game.gameType === "abacus"
    ? <AbacusRounds game={game} onFinish={onFinish} footer={footer} onAgain={onAgain} />
    : <ChoiceRounds game={game} onFinish={onFinish} footer={footer} onAgain={onAgain} />;
}

type PlayerProps = { game: LearningGame; onFinish?: (correct: number, total: number) => void; footer?: ReactNode; onAgain?: () => void };

function useFinishOnce(finished: boolean, correct: number, total: number, onFinish?: (c: number, t: number) => void) {
  const fired = useRef(false);
  useEffect(() => {
    if (finished && !fired.current) { fired.current = true; onFinish?.(correct, total); }
  }, [finished, correct, total, onFinish]);
}

function Progress({ index, total }: { index: number; total: number }) {
  const colors = useColors();
  return (
    <View style={styles.progress} accessibilityLabel={`Round ${Math.min(index + 1, total)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i < index ? colors.success : i === index ? brand.orange : colors.border }]} />
      ))}
    </View>
  );
}

function Finished({ title, correct, total, footer, onAgain }: { title: string; correct: number; total: number; footer?: ReactNode; onAgain?: () => void }) {
  const colors = useColors();
  const stars = total === 0 ? 0 : correct === total ? 3 : correct / total >= 0.6 ? 2 : 1;
  return (
    <Animated.View entering={ZoomIn} style={styles.done} accessibilityLiveRegion="polite">
      <Text style={{ fontSize: 44 }}>{correct === total ? "🏆" : "🎉"}</Text>
      <Text style={[styles.doneText, { color: colors.success }]}>{title} complete!</Text>
      <Text style={{ fontSize: 26 }}>{"⭐".repeat(stars)}</Text>
      <Text style={[styles.scoreText, { color: colors.text }]}>{correct} of {total} right first time</Text>
      {footer}
      {onAgain && (
        <Pressable onPress={onAgain} style={styles.primary} accessibilityRole="button">
          <Feather name="rotate-ccw" size={14} color="#FFFFFF" /><Text style={styles.primaryText}>Play again</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

function ChoiceRounds({ game, onFinish, footer, onAgain }: PlayerProps) {
  const colors = useColors();
  const rounds = game.content.rounds ?? [];
  const [index, setIndex] = useState(0);
  const [missed, setMissed] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const correct = rounds.length - missed.size;
  const finished = index >= rounds.length;
  useFinishOnce(finished && rounds.length > 0, correct, rounds.length, onFinish);
  if (rounds.length === 0) return <Text style={{ color: colors.muted }}>This game has no rounds yet.</Text>;
  if (finished) return <Finished title={game.title} correct={correct} total={rounds.length} footer={footer} onAgain={onAgain} />;
  const round = rounds[index];

  function pick(choice: string) {
    if (right) return;
    if (choice !== round.answer) {
      setMissed((m) => new Set(m).add(index));
      setWrong(choice);
      say(round.speech || round.prompt);
      return;
    }
    setRight(choice);
    setTimeout(() => { setIndex((i) => i + 1); setRight(null); setWrong(null); }, 700);
  }

  return (
    <View style={styles.game}>
      <Progress index={index} total={rounds.length} />
      <Text style={[styles.prompt, { color: colors.text }]}>{round.prompt}</Text>
      <Animated.View key={index} entering={FadeIn} style={[styles.visual, { backgroundColor: colors.primarySoft }]}>
        {!!round.emoji && <Text style={{ fontSize: 44 }}>{round.emoji}</Text>}
        <Text style={[styles.visualText, { color: colors.text }]}>{round.visual}</Text>
      </Animated.View>
      <Pressable onPress={() => say(round.speech || round.visual)} style={styles.hear} accessibilityRole="button" accessibilityLabel="Listen">
        <Feather name="volume-2" size={16} color={colors.primaryInk} /><Text style={[styles.hearText, { color: colors.primaryInk }]}>Listen</Text>
      </Pressable>
      <View style={styles.choices}>
        {round.choices.map((c) => {
          const isRight = right === c;
          const isWrong = wrong === c;
          return (
            <Pressable key={c} onPress={() => pick(c)} accessibilityRole="button" accessibilityLabel={c}
              style={[styles.choice, { borderColor: isRight ? colors.success : isWrong ? colors.danger : colors.border, backgroundColor: isRight ? colors.successSoft : colors.card }]}>
              <Text style={[styles.choiceText, { color: colors.text }]} adjustsFontSizeToFit numberOfLines={1}>{c}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.message, { color: wrong ? colors.danger : colors.success }]}>{right ? "Correct! ⭐" : wrong ? "Not quite — try again!" : ""}</Text>
    </View>
  );
}

function AbacusRounds({ game, onFinish, footer, onAgain }: PlayerProps) {
  const colors = useColors();
  const targets = game.content.targets ?? [];
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState<Set<number>>(new Set());
  const [missed, setMissed] = useState<Set<number>>(new Set());
  const [message, setMessage] = useState("");
  const [locked, setLocked] = useState(false);
  const correct = targets.length - missed.size;
  const finished = index >= targets.length;
  useFinishOnce(finished && targets.length > 0, correct, targets.length, onFinish);
  if (targets.length === 0) return <Text style={{ color: colors.muted }}>This game has no rounds yet.</Text>;
  if (finished) return <Finished title={game.title} correct={correct} total={targets.length} footer={footer} onAgain={onAgain} />;
  const target = targets[index];

  const toggle = (i: number) => { if (!locked) setMoved((m) => { const n = new Set(m); if (n.has(i)) n.delete(i); else n.add(i); return n; }); };
  function check() {
    if (locked) return;
    if (moved.size !== target) {
      setMissed((m) => new Set(m).add(index));
      setMessage(`You moved ${moved.size}. Try showing ${target}.`);
      return;
    }
    setLocked(true);
    setMessage("Correct! ⭐");
    setTimeout(() => { setIndex((i) => i + 1); setMoved(new Set()); setMessage(""); setLocked(false); }, 700);
  }

  return (
    <View style={styles.game}>
      <Progress index={index} total={targets.length} />
      <Text style={[styles.prompt, { color: colors.text }]}>Move {target} {target === 1 ? "bead" : "beads"}</Text>
      <Pressable onPress={() => say(`Move ${target} beads`)} style={styles.hear} accessibilityRole="button">
        <Feather name="volume-2" size={16} color={colors.primaryInk} /><Text style={[styles.hearText, { color: colors.primaryInk }]}>Hear number</Text>
      </Pressable>
      <View style={styles.frame}>
        {[0, 1].map((row) => (
          <View key={row} style={styles.rod}>
            {[0, 1, 2, 3, 4].map((col) => {
              const i = row * 5 + col;
              const on = moved.has(i);
              return <Pressable key={i} onPress={() => toggle(i)} accessibilityRole="button" accessibilityLabel={`Bead ${i + 1}`} accessibilityState={{ selected: on }}
                style={[styles.bead, { backgroundColor: on ? "#7C3AED" : "#F97316", transform: [{ translateX: on ? 14 : 0 }] }]} />;
            })}
          </View>
        ))}
      </View>
      <Pressable onPress={check} style={styles.primary} accessibilityRole="button"><Text style={styles.primaryText}>Check {moved.size} {moved.size === 1 ? "bead" : "beads"}</Text></Pressable>
      <Text style={[styles.message, { color: locked ? colors.success : colors.danger }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  game: { alignItems: "center", gap: space.md },
  progress: { flexDirection: "row", gap: 6 },
  dot: { width: 22, height: 6, borderRadius: 3 },
  prompt: { fontFamily: fonts.bold, fontSize: 18, textAlign: "center" },
  visual: { alignSelf: "stretch", borderRadius: radius.lg, padding: space.lg, alignItems: "center", gap: 4 },
  visualText: { fontFamily: fonts.bold, fontSize: 30, textAlign: "center" },
  hear: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  hearText: { fontFamily: fonts.semibold, fontSize: 13 },
  choices: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.md },
  choice: { minWidth: 84, height: 72, paddingHorizontal: 14, borderRadius: radius.lg, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  choiceText: { fontFamily: fonts.bold, fontSize: 26 },
  message: { fontFamily: fonts.semibold, fontSize: 14, minHeight: 20, textAlign: "center" },
  primary: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: brand.orange, borderRadius: radius.pill, paddingHorizontal: 20, paddingVertical: 11 },
  primaryText: { fontFamily: fonts.bold, fontSize: 14, color: "#FFFFFF" },
  frame: { borderWidth: 8, borderColor: "#92400E", backgroundColor: "#FEF3C7", borderRadius: radius.md, padding: 10, gap: 8 },
  rod: { flexDirection: "row", gap: 6, borderBottomWidth: 4, borderBottomColor: "#B45309", paddingVertical: 4, paddingRight: 16 },
  bead: { width: 34, height: 34, borderRadius: 12 },
  done: { alignItems: "center", gap: space.sm, paddingVertical: space.xl },
  doneText: { fontFamily: fonts.bold, fontSize: 18, textAlign: "center" },
  scoreText: { fontFamily: fonts.semibold, fontSize: 14 },
});
