import React from "react";
import { StyleSheet } from "react-native";
import { ArrowRight } from "lucide-react-native";
import {
  GoalProgressCard,
  OliveCelebration,
  ResultHero,
  ResultSummaryLayout,
  SummaryStatTile,
  SuryoyeButton,
} from "@suryoye-ui";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSessionCelebration } from "../../post-session/hooks/useSessionCelebration";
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

const MOSTLY_WRONG_PCT = 50;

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
  const mostlyWrong = accuracy < MOSTLY_WRONG_PCT;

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
          icon={<OliveCelebration {...olive} />}
          title={allDueFinished && !mostlyWrong ? "Helemaal bijgewerkt!" : "Ronde voltooid!"}
          subtitle={
            canContinueDue
              ? `Nog ${remainingLabel} klaar voor vandaag`
              : mostlyWrong
                ? "Je fouten komen terug in de herhaling."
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
      statusLines={{ activeToday }}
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
