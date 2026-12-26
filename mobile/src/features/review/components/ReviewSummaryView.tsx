import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, CheckCircle2, Flame, Sparkles } from "lucide-react-native";
import { ResultHero } from "../../../components/suryoye-ui/ResultHero";
import { SmoothProgressBar } from "../../../components/suryoye-ui/SmoothProgressBar";
import { SummaryStatTile } from "../../../components/suryoye-ui/SummaryStatTile";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { useAppStore } from "../../../store/useAppStore";
import { ReviewSessionMode } from "../model/reviewBatchBuilder";
import { resolvePlannedReviewCounts } from "../model/reviewDueModel";

interface ReviewSummaryViewProps {
  mode: ReviewSessionMode;
  cardCount: number;
  wordCount: number;
  scriptCount: number;
  accuracy: number;
  sessionXp: number;
  remainingWordDueCount: number;
  remainingScriptDueCount: number;
  onNextRound: () => void;
  onFinish: () => void;
}

export const ReviewSummaryView: React.FC<ReviewSummaryViewProps> = ({
  mode,
  cardCount,
  wordCount,
  scriptCount,
  accuracy,
  sessionXp,
  remainingWordDueCount,
  remainingScriptDueCount,
  onNextRound,
  onFinish,
}) => {
  const theme = useSuryoyeTheme();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const currentStreak = useAppStore((s) => s.currentStreak);
  const remainingDueCount = remainingWordDueCount + remainingScriptDueCount;
  const remainingLabel =
    remainingWordDueCount > 0 && remainingScriptDueCount > 0
      ? `${remainingWordDueCount} ${remainingWordDueCount === 1 ? "woord" : "woorden"} en ${remainingScriptDueCount} ${remainingScriptDueCount === 1 ? "teken" : "tekens"}`
      : remainingWordDueCount > 0
        ? `${remainingWordDueCount} ${remainingWordDueCount === 1 ? "woord" : "woorden"}`
        : `${remainingScriptDueCount} ${remainingScriptDueCount === 1 ? "teken" : "tekens"}`;
  const mixLabel =
    wordCount > 0 && scriptCount > 0 ? "Woorden en tekens" : scriptCount > 0 ? "Tekens" : "Woorden";

  const dailyPct = Math.min(100, Math.round((todayXp / Math.max(1, dailyGoalXp)) * 100));
  const dailyGoalReached = todayXp >= dailyGoalXp;
  const allDueFinished = mode === "due" && remainingDueCount === 0;
  const canContinueDue = mode === "due" && remainingDueCount > 0;
  const nextRoundSize = resolvePlannedReviewCounts(
    remainingWordDueCount,
    remainingScriptDueCount
  ).totalCount;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.wrapper}>
        <ResultHero
          icon={
            allDueFinished ? (
              <CheckCircle2 size={38} color={theme.oliveText} />
            ) : (
              <Sparkles size={38} color={theme.oliveText} />
            )
          }
          title={allDueFinished ? "Helemaal bijgewerkt!" : "Ronde voltooid!"}
          subtitle={
            canContinueDue
              ? `Nog ${remainingLabel} klaar voor vandaag`
              : mode === "struggle"
                ? "Je moeilijke woorden zijn weer versterkt."
                : "Je geheugen is weer aangescherpt voor vandaag."
          }
          tone="olive"
          size="lg"
          style={styles.hero}
        />

        <View style={styles.kpiRow}>
          <SummaryStatTile value={cardCount} label={mixLabel} tone="olive" />
          <SummaryStatTile value={`${accuracy}%`} label="Goed" tone="primary" />
          <SummaryStatTile value={`+${sessionXp}`} label="XP" tone="saffron" />
        </View>

        <View
          style={[
            styles.goalCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.goalHeader}>
            <View style={styles.goalLeft}>
              <Flame
                size={15}
                color={dailyGoalReached ? theme.oliveText : theme.saffronText}
                fill={dailyGoalReached ? theme.olive : theme.saffronText}
              />
              <Text style={[styles.goalTitle, { color: theme.textPrimary }]}>
                Dagdoel ({currentStreak}d streak)
              </Text>
            </View>
            <Text style={[styles.goalMeta, { color: theme.textSecondary }]}>
              {todayXp} / {dailyGoalXp} XP
            </Text>
          </View>
          <SmoothProgressBar
            fullWidth
            progressPct={Math.max(dailyPct, todayXp > 0 ? 5 : 0)}
            trackColor={theme.surface}
            fillColor={dailyGoalReached ? theme.olive : theme.saffronIndicator}
            height={7}
          />
        </View>

        <View style={styles.actions}>
          {canContinueDue ? (
            <>
              <SuryoyeButton
                label={`Nog een ronde (${nextRoundSize})`}
                variant="growth"
                haptic="none"
                trailingIcon={<ArrowRight size={18} color={theme.onOlive} />}
                onPress={onNextRound}
                style={styles.fullWidthBtn}
              />
              <SuryoyeButton
                label="Klaar"
                variant="secondary"
                haptic="none"
                onPress={onFinish}
                style={styles.fullWidthBtn}
              />
            </>
          ) : (
            <>
              <SuryoyeButton
                label="Klaar"
                variant="growth"
                haptic="none"
                onPress={onFinish}
                style={styles.fullWidthBtn}
              />
              {mode === "early" && (
                <SuryoyeButton
                  label="Nog een rondje"
                  variant="secondary"
                  haptic="none"
                  onPress={onNextRound}
                  style={styles.fullWidthBtn}
                />
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  wrapper: {
    flexGrow: 1,
    ...centeredContentStyle,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  hero: {
    marginBottom: 22,
  },
  kpiRow: { flexDirection: "row", gap: 10, width: "100%", marginBottom: 14 },
  goalCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 22,
  },
  goalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  goalLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  goalTitle: { fontFamily: "NotoSans-Bold", fontSize: 13 },
  goalMeta: { fontFamily: "NotoSans-Bold", fontSize: 12 },
  actions: { width: "100%", gap: 10 },
  fullWidthBtn: { width: "100%" },
});
