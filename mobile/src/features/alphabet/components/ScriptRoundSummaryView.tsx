import React from "react";
import { StyleSheet } from "react-native";
import { ArrowRight, Award, Leaf, RotateCcw, Sparkles } from "lucide-react-native";
import { OliveCelebration, ResultHero, ResultSummaryLayout, SuryoyeButton } from "@suryoye-ui";
import { formatLessonShortfallNl } from "../../../core/config/examLevelOptions";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { useSessionCelebration } from "../../post-session/hooks/useSessionCelebration";
import { buildSummaryStatusLines } from "../../post-session/summaryStatusLines";
import type { ScriptLessonSummaryMeta } from "../model/scriptLessonCompletionModel";
import { OpenedWordsCard, RoundSignsCard } from "./OpenedWordsCard";
import type { RoundSign } from "../model/roundSigns";

interface ScriptRoundSummaryViewProps {
  summaryMeta: ScriptLessonSummaryMeta;
  signs: readonly RoundSign[];
  onNext: () => void;
  onRestart: () => void;
  onBack: () => void;
}

/** End of one letter round: the words it opened, or its signs when nothing opened yet. */
export const ScriptRoundSummaryView: React.FC<ScriptRoundSummaryViewProps> = ({
  summaryMeta,
  signs,
  onNext,
  onRestart,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const activeToday = useAppStore(formatActiveTodayNl);
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const { olive } = useSessionCelebration({ sessionXp: summaryMeta.earnedXp });
  const { passed, isEarned, requirement, roundOutcome, wasAlreadyPassed } = summaryMeta;
  const { opened, known, next, isNextWords } = roundOutcome ?? {};
  const hasOpened = passed && Boolean(opened?.shown.length);

  const title = !passed
    ? "Nog niet behaald"
    : hasOpened
      ? "Nu kun je dit lezen"
      : (known?.titleNl ?? "Letterronde behaald");
  const shortfallNl = requirement
    ? formatLessonShortfallNl(requirement.level, requirement.correct, requirement.total) +
      (wasAlreadyPassed ? " De ronde blijft behaald." : "")
    : "Oefen deze letters nog een keer.";
  const subtitle = !passed
    ? shortfallNl
    : ((hasOpened ? known?.titleNl : known?.remainingNl) ?? undefined);

  const statusLines = [
    { icon: Sparkles, text: `+${summaryMeta.earnedXp} XP`, reached: passed },
    ...buildSummaryStatusLines(activeToday, formatDailyGoalProgressNl(todayXp, dailyGoalXp)),
  ];

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={
            isEarned ? (
              <OliveCelebration {...olive} />
            ) : passed ? (
              <Leaf size={36} color={theme.oliveText} />
            ) : (
              <Award size={36} color={theme.saffronText} />
            )
          }
          title={title}
          subtitle={subtitle}
          tone={passed ? "olive" : "saffron"}
          size="md"
        />
      }
      progress={
        hasOpened && opened ? (
          <OpenedWordsCard opened={opened} />
        ) : passed && signs.length > 0 ? (
          <RoundSignsCard signs={signs} />
        ) : undefined
      }
      statusLines={statusLines}
      actions={
        <>
          {passed && next && (
            <SuryoyeButton
              label={next.labelNl}
              variant="primary"
              trailingIcon={ArrowRight}
              onPress={onNext}
              style={styles.actionBtn}
            />
          )}
          {!passed && (
            <SuryoyeButton
              label="Opnieuw proberen"
              variant="primary"
              icon={RotateCcw}
              onPress={onRestart}
              style={styles.actionBtn}
            />
          )}
          {!passed && next && isNextWords && (
            <SuryoyeButton
              label="Liever woorden"
              variant="secondary"
              onPress={onNext}
              style={styles.actionBtn}
            />
          )}
          <SuryoyeButton
            label="Terug naar leerpad"
            variant={passed ? "secondary" : "ghost"}
            onPress={onBack}
            style={styles.actionBtn}
          />
        </>
      }
    />
  );
};

const styles = StyleSheet.create({ actionBtn: { width: "100%" } });
