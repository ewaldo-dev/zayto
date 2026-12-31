import React from "react";
import { StyleSheet } from "react-native";
import { ArrowRight, Leaf } from "lucide-react-native";
import {
  GoalProgressCard,
  OliveCelebration,
  ResultHero,
  ResultSummaryLayout,
  SummaryStatTile,
  SuryoyeButton,
} from "@suryoye-ui";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import { isEarnedResult } from "../../../core/progress/earnedResult";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { useSessionCelebration } from "../../post-session/hooks/useSessionCelebration";
import { buildSummaryStatusLines } from "../../post-session/summaryStatusLines";
import { useStoreReviewPrompt } from "../../store-review/hooks/useStoreReviewPrompt";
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
  const activeToday = useAppStore(formatActiveTodayNl);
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

  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const { olive, fromPct } = useSessionCelebration({ sessionXp });
  const allDueFinished = mode === "due" && remainingDueCount === 0;
  // A round has at most a few dozen first tries, so rounding never moves it across the half.
  const isEarned = isEarnedResult(accuracy, 100);

  useStoreReviewPrompt({
    eligible: allDueFinished && accuracy >= 80 && currentStreak >= 5,
    moment: "srs_all_due_streak",
  });
  const canContinueDue = mode === "due" && remainingDueCount > 0;
  const nextRoundSize = resolvePlannedReviewCounts(
    remainingWordDueCount,
    remainingScriptDueCount
  ).totalCount;

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={
            isEarned ? <OliveCelebration {...olive} /> : <Leaf size={38} color={theme.oliveText} />
          }
          title={allDueFinished && isEarned ? "Helemaal bijgewerkt!" : "Ronde voltooid!"}
          subtitle={
            canContinueDue
              ? `Nog ${remainingLabel} klaar voor vandaag`
              : !isEarned
                ? "Je fouten komen terug in de herhaling."
                : mode === "missed"
                  ? "Je hebt je fouten van vandaag geoefend."
                  : mode === "struggle"
                    ? "Je moeilijke woorden zijn weer versterkt."
                    : "Je geheugen is weer aangescherpt voor vandaag."
          }
          tone="olive"
          size="lg"
        />
      }
      stats={
        <>
          <SummaryStatTile value={cardCount} label={mixLabel} tone="olive" />
          <SummaryStatTile value={`${accuracy}%`} label="Goed" tone="primary" />
          <SummaryStatTile value={`+${sessionXp}`} label="XP" tone="saffron" />
        </>
      }
      progress={
        <GoalProgressCard
          title="Dagdoel"
          meta={daily.metaNl}
          progressPct={daily.pct}
          hint={daily.hintNl}
          fromPct={fromPct}
          tone={daily.reached ? "olive" : "saffron"}
        />
      }
      statusLines={buildSummaryStatusLines(activeToday)}
      actions={
        canContinueDue ? (
          <>
            <SuryoyeButton
              label={`Nog een ronde (${nextRoundSize})`}
              variant="growth"
              trailingIcon={ArrowRight}
              onPress={onNextRound}
              style={styles.fullWidthBtn}
            />
            <SuryoyeButton
              label="Klaar"
              variant="secondary"
              onPress={onFinish}
              style={styles.fullWidthBtn}
            />
          </>
        ) : (
          <>
            <SuryoyeButton
              label="Klaar"
              variant="growth"
              onPress={onFinish}
              style={styles.fullWidthBtn}
            />
            {mode === "early" && (
              <SuryoyeButton
                label="Nog een rondje"
                variant="secondary"
                onPress={onNextRound}
                style={styles.fullWidthBtn}
              />
            )}
          </>
        )
      }
    />
  );
};

const styles = StyleSheet.create({
  fullWidthBtn: { width: "100%" },
});
