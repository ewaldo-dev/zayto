import React from "react";
import { StyleSheet } from "react-native";
import { ArrowRight, Award, Leaf, RotateCcw } from "lucide-react-native";
import {
  GoalProgressCard,
  OliveCelebration,
  ResultHero,
  ResultSummaryLayout,
  SummaryStatTile,
  SuryoyeButton,
} from "@suryoye-ui";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import {
  computeVisibleProgressPct,
  formatDailyGoalProgressNl,
  formatMilestoneProximityNl,
} from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { formatLessonShortfallNl } from "../../../core/config/examLevelOptions";
import { ScriptLessonDefinition } from "../engine/scriptCurriculum";
import { ScriptLessonSummaryMeta } from "../model/scriptLessonCompletionModel";
import { useSessionCelebration } from "../../post-session/hooks/useSessionCelebration";
import { buildSummaryStatusLines } from "../../post-session/summaryStatusLines";
import { useStoreReviewPrompt } from "../../store-review/hooks/useStoreReviewPrompt";
import { getScriptWording } from "../../../engine/scriptWording";

interface ScriptLessonSummaryViewProps {
  lessonTitleNl: string;
  summaryMeta: ScriptLessonSummaryMeta;
  isRemediationMode: boolean;
  isWeakMode: boolean;
  isSpeakingCatchUpMode?: boolean;
  nextScriptLesson: ScriptLessonDefinition | null;
  onStartPhaseExam: () => void;
  onOpenNextLesson: (lessonId: string) => void;
  onRestart: () => void;
  onBack: () => void;
}

export const ScriptLessonSummaryView: React.FC<ScriptLessonSummaryViewProps> = ({
  lessonTitleNl,
  summaryMeta,
  isRemediationMode,
  isWeakMode,
  isSpeakingCatchUpMode = false,
  nextScriptLesson,
  onStartPhaseExam,
  onOpenNextLesson,
  onRestart,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const wording = getScriptWording();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const activeToday = useAppStore(formatActiveTodayNl);
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const passedThisRun = summaryMeta.passed;
  const { isEarned } = summaryMeta;
  const isNothingSpoken = isSpeakingCatchUpMode && !isEarned;
  const { olive, fromPct } = useSessionCelebration({ sessionXp: summaryMeta.earnedXp });
  const { scriptProgress, spokenCoverage, requirement } = summaryMeta;
  const showScriptProgress =
    !isRemediationMode && !isWeakMode && !isSpeakingCatchUpMode && Boolean(scriptProgress);
  const completedLessons = scriptProgress?.completedLessons ?? 0;
  const totalLessons = scriptProgress?.totalLessons ?? 0;
  const progressPct = computeVisibleProgressPct(completedLessons, totalLessons);
  const isScriptExamPassed = scriptProgress?.isScriptExamPassed ?? false;
  const scriptHint = isScriptExamPassed
    ? undefined
    : formatMilestoneProximityNl(
        completedLessons,
        totalLessons,
        "les",
        "lessen",
        wording.examInSentenceNl
      );
  const isPracticeFinished =
    showScriptProgress && isScriptExamPassed && passedThisRun && !nextScriptLesson;
  const allScriptLessonsDone = totalLessons > 0 && completedLessons >= totalLessons;

  useStoreReviewPrompt({
    eligible:
      !isRemediationMode &&
      !isWeakMode &&
      !isSpeakingCatchUpMode &&
      passedThisRun &&
      allScriptLessonsDone,
    moment: "script_lesson_s6_passed",
  });

  const title = isSpeakingCatchUpMode
    ? isNothingSpoken
      ? "Bewaard voor later"
      : "Uitspraak bijgewerkt"
    : isRemediationMode
      ? "Fouten geoefend"
      : isWeakMode
        ? "Zwakke tekens geoefend"
        : passedThisRun
          ? "Schriftles behaald"
          : summaryMeta.wasAlreadyPassed
            ? "Schriftles herhaald"
            : "Nog niet behaald";

  const subtitle = isSpeakingCatchUpMode
    ? isNothingSpoken
      ? "Je klanken staan klaar voor een volgende keer."
      : spokenCoverage
        ? `Je hebt nu ${spokenCoverage.spoken} van de ${spokenCoverage.total} schriftklanken hardop geoefend.`
        : "Je uitspraakronde is afgerond."
    : isRemediationMode
      ? `${wording.examSubjectNl} staat weer open voor een nieuwe poging.`
      : isWeakMode
        ? "Je schrift-SRS is bijgewerkt op basis van deze oefenronde."
        : passedThisRun
          ? `Je herkent de tekens van "${lessonTitleNl}".`
          : requirement
            ? formatLessonShortfallNl(requirement.level, requirement.correct, requirement.total) +
              (summaryMeta.wasAlreadyPassed ? " De les blijft behaald." : "")
            : "Oefen deze schriftles nog een keer.";

  const showXpTile = !isSpeakingCatchUpMode || summaryMeta.earnedXp > 0;
  const showStats = !isSpeakingCatchUpMode || showXpTile;

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={
            isEarned ? (
              <OliveCelebration {...olive} />
            ) : passedThisRun ? (
              <Leaf size={36} color={theme.oliveText} />
            ) : (
              <Award size={36} color={theme.saffronText} />
            )
          }
          title={title}
          subtitle={subtitle}
          tone={passedThisRun ? "olive" : "saffron"}
          size="md"
        />
      }
      stats={
        showStats ? (
          <>
            {!isSpeakingCatchUpMode && (
              <SummaryStatTile value={`${summaryMeta.accuracyPct}%`} label="Score" tone="neutral" />
            )}
            {showXpTile && (
              <SummaryStatTile value={`+${summaryMeta.earnedXp}`} label="XP" tone="olive" />
            )}
          </>
        ) : undefined
      }
      progress={
        showScriptProgress ? (
          <GoalProgressCard
            title="Voortgang schrift"
            meta={`${completedLessons} van ${totalLessons} lessen`}
            progressPct={progressPct}
            hint={scriptHint}
            tone="olive"
          />
        ) : (
          <GoalProgressCard
            title="Dagdoel"
            meta={daily.metaNl}
            progressPct={daily.pct}
            hint={daily.hintNl}
            fromPct={fromPct}
            tone={daily.reached ? "olive" : "saffron"}
          />
        )
      }
      statusLines={buildSummaryStatusLines(activeToday, showScriptProgress ? daily : undefined)}
      actions={
        <>
          {isSpeakingCatchUpMode ? (
            <SuryoyeButton
              label="Klaar"
              variant="primary"
              trailingIcon={ArrowRight}
              onPress={onBack}
              style={styles.actionBtn}
            />
          ) : isRemediationMode ? (
            <SuryoyeButton
              label={`Start ${wording.examAfterStartNl}`}
              variant="saffron"
              trailingIcon={ArrowRight}
              onPress={onStartPhaseExam}
              style={styles.actionBtn}
            />
          ) : isWeakMode ? (
            <SuryoyeButton
              label="Terug naar voortgang"
              variant="growth"
              trailingIcon={ArrowRight}
              onPress={onBack}
              style={styles.actionBtn}
            />
          ) : passedThisRun && nextScriptLesson ? (
            <SuryoyeButton
              label={`Volgende: ${nextScriptLesson.dashboardTitleNl}`}
              variant="primary"
              trailingIcon={ArrowRight}
              onPress={() => onOpenNextLesson(nextScriptLesson.id)}
              style={styles.actionBtn}
            />
          ) : isPracticeFinished ? (
            <SuryoyeButton
              label="Terug naar leerpad"
              variant="primary"
              trailingIcon={ArrowRight}
              onPress={onBack}
              style={styles.actionBtn}
            />
          ) : passedThisRun ? (
            <SuryoyeButton
              label={`Start ${wording.examAfterStartNl}`}
              variant="saffron"
              trailingIcon={ArrowRight}
              onPress={onStartPhaseExam}
              style={styles.actionBtn}
            />
          ) : (
            <SuryoyeButton
              label="Opnieuw proberen"
              variant="primary"
              icon={RotateCcw}
              onPress={onRestart}
              style={styles.actionBtn}
            />
          )}

          {!isSpeakingCatchUpMode && !isWeakMode && !isPracticeFinished && (
            <SuryoyeButton
              label="Terug naar leerpad"
              variant="secondary"
              onPress={onBack}
              style={styles.actionBtn}
            />
          )}
        </>
      }
    />
  );
};

const styles = StyleSheet.create({
  actionBtn: {
    width: "100%",
  },
});
