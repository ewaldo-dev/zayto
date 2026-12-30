import React from "react";
import { StyleSheet, Text } from "react-native";
import { ArrowRight, BookOpen, CheckCircle2, RotateCcw } from "lucide-react-native";
import {
  GoalProgressCard,
  Pill,
  ResultHero,
  ResultSummaryLayout,
  SuryoyeButton,
} from "@suryoye-ui";
import type { StoryCompletionResult } from "../../../core/db/repositories";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { useStoreReviewPrompt } from "../../store-review/hooks/useStoreReviewPrompt";

interface StoryCompletionViewProps {
  storyTitleNl: string;
  totalCount: number;
  correctCount: number;
  completionResult: StoryCompletionResult | null;
  onFinishToPath: () => void;
  onOpenPostReview: () => void;
  onRestartStory: () => void;
}

/** Peak-End summary shown after the comprehension questions of Chapter Story Mode. */
export const StoryCompletionView: React.FC<StoryCompletionViewProps> = ({
  storyTitleNl,
  totalCount,
  correctCount,
  completionResult,
  onFinishToPath,
  onOpenPostReview,
  onRestartStory,
}) => {
  const theme = useSuryoyeTheme();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const activeToday = useAppStore(formatActiveTodayNl);
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const allRight = correctCount === totalCount;
  const awardedXp = completionResult?.awardedXp ?? 0;

  useStoreReviewPrompt({
    eligible: totalCount > 0 && allRight,
    moment: "chapter_story_perfect",
  });

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={<CheckCircle2 size={34} color={allRight ? theme.oliveText : theme.primaryText} />}
          kicker="VERHAAL AFGEROND"
          title={storyTitleNl}
          subtitle={`${correctCount} van ${totalCount} begripsvragen goed`}
          tone={allRight ? "olive" : "primary"}
          size="md"
          bordered
        >
          {awardedXp > 0 && (
            <Pill
              label={`+${awardedXp} XP voor eerste afronding`}
              tone="olive"
              size="md"
              style={styles.xpPill}
            />
          )}
          <Text style={[styles.completeNote, { color: theme.textSecondary }]}>
            {allRight
              ? "Je hebt de rode draad en details van dit Surayt-verhaal goed begrepen."
              : "Je hebt het hele verhaal doorgenomen. Lees het gerust nog eens rustig na met de audio erbij."}
          </Text>
        </ResultHero>
      }
      progress={
        <GoalProgressCard
          title="Dagdoel"
          meta={daily.metaNl}
          progressPct={daily.pct}
          hint={daily.hintNl}
          tone={daily.reached ? "olive" : "saffron"}
        />
      }
      statusLines={{ activeToday }}
      actions={
        <>
          <SuryoyeButton
            label="Terug naar leerpad"
            variant="primary"
            trailingIcon={ArrowRight}
            accessibilityLabel="Terug naar leerpad"
            onPress={onFinishToPath}
            style={styles.fullWidthBtn}
          />

          <SuryoyeButton
            label="Teruglezen met vertaling"
            variant="secondary"
            icon={BookOpen}
            accessibilityLabel="Teruglezen met vertaling"
            onPress={onOpenPostReview}
            style={styles.fullWidthBtn}
          />

          <SuryoyeButton
            label="Verhaal opnieuw oefenen"
            variant="ghost"
            icon={RotateCcw}
            accessibilityLabel="Verhaal opnieuw oefenen"
            onPress={onRestartStory}
            style={styles.fullWidthBtn}
          />
        </>
      }
    />
  );
};

const styles = StyleSheet.create({
  xpPill: {
    alignSelf: "center",
    marginTop: 10,
  },
  completeNote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    paddingHorizontal: 10,
    marginTop: 8,
  },
  fullWidthBtn: { width: "100%" },
});
