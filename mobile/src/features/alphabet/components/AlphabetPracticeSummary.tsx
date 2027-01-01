import React from "react";
import { StyleSheet } from "react-native";
import { Leaf, RotateCcw } from "lucide-react-native";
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

interface AlphabetPracticeSummaryProps {
  correctCount: number;
  totalCount: number;
  earnedXp: number;
  onRestart: () => void;
  onBack: () => void;
}

export const AlphabetPracticeSummary: React.FC<AlphabetPracticeSummaryProps> = ({
  correctCount,
  totalCount,
  earnedXp,
  onRestart,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const activeToday = useAppStore(formatActiveTodayNl);
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const accuracyPct = Math.round((correctCount / Math.max(1, totalCount)) * 100);
  const isEarned = isEarnedResult(correctCount, totalCount);
  const { olive, fromPct } = useSessionCelebration({ sessionXp: earnedXp });

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={
            isEarned ? <OliveCelebration {...olive} /> : <Leaf size={36} color={theme.oliveText} />
          }
          title="Alfabetronde voltooid"
          subtitle={
            isEarned
              ? "Goed geoefend met letters, verbindingsvormen en klinkers."
              : "Met elke ronde worden de letters vertrouwder."
          }
          tone="olive"
          size="md"
        />
      }
      stats={
        <>
          <SummaryStatTile
            value={`${correctCount}/${totalCount}`}
            label="Goed"
            tone="neutral"
            compact
          />
          <SummaryStatTile value={`${accuracyPct}%`} label="Score" tone="olive" compact />
          <SummaryStatTile value={`+${earnedXp} XP`} label="Beloning" tone="primary" compact />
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
        <>
          <SuryoyeButton
            label="Nog een ronde"
            variant="primary"
            icon={RotateCcw}
            onPress={onRestart}
            style={styles.fullWidthBtn}
          />

          <SuryoyeButton
            label="Terug naar alfabet"
            variant="secondary"
            onPress={onBack}
            style={styles.fullWidthBtn}
          />
        </>
      }
    />
  );
};

const styles = StyleSheet.create({
  fullWidthBtn: {
    width: "100%",
  },
});
