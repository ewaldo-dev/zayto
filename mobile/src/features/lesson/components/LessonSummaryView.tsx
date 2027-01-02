import React from "react";
import { StyleSheet } from "react-native";
import {
  ArrowRight,
  Award,
  CircleCheck,
  ClipboardCheck,
  Leaf,
  RotateCcw,
  Route,
  Sparkles,
} from "lucide-react-native";
import {
  GoalProgressCard,
  OliveCelebration,
  ResultHero,
  ResultHeroTone,
  ResultSummaryLayout,
  SummaryStatTile,
  SuryoyeButton,
  SuryoyeButtonVariant,
} from "@suryoye-ui";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import {
  computeVisibleProgressPct,
  formatChapterRoundMetaNl,
  formatDailyGoalProgressNl,
} from "../../../core/progress/goalGradientModel";
import { LESSON_ROUND_WORDS } from "../../../engine/learningPathMeta";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { useSessionCelebration } from "../../post-session/hooks/useSessionCelebration";
import { buildSummaryStatusLines } from "../../post-session/summaryStatusLines";
import { formatMistakesNl, formatPracticeMistakesNl } from "../../review/model/reviewDueModel";
import type { MissedWordsPractice } from "../hooks/useMissedWordsPractice";
import {
  LessonCompletionResolution,
  LessonCompletionSnapshot,
} from "../model/lessonCompletionModel";

interface LessonSummaryViewProps {
  resolution: LessonCompletionResolution;
  completionSnapshot?: LessonCompletionSnapshot | null;
  isSpeakingCatchUp?: boolean;
  wordCount: number;
  /** First tries of the graded questions; both 0 in a round without them. */
  correctCount: number;
  totalCount: number;
  isEarned: boolean;
  sessionXp: number;
  isTransitioning?: boolean;
  missedWords?: MissedWordsPractice;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
  onExitToPath?: () => void;
}

export const LessonSummaryView: React.FC<LessonSummaryViewProps> = ({
  resolution,
  completionSnapshot = null,
  isSpeakingCatchUp = false,
  wordCount,
  correctCount,
  totalCount,
  isEarned,
  sessionXp,
  isTransitioning = false,
  missedWords,
  onPrimaryAction,
  onSecondaryAction,
  onExitToPath = () => {},
}) => {
  const theme = useSuryoyeTheme();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const activeToday = useAppStore(formatActiveTodayNl);
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const accuracyPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100;
  const { primaryAction, secondaryAction } = resolution;

  const isSaffron = primaryAction.tone === "saffron";
  const isOlive = primaryAction.tone === "olive";
  const primaryVariant: SuryoyeButtonVariant = isSaffron
    ? "saffron"
    : isOlive
      ? "growth"
      : "primary";

  // With stats the badge holds the olive or its leaf, which never stands on a warning color.
  const heroTone: ResultHeroTone = resolution.showStats
    ? "olive"
    : primaryAction.kind === "start_remediation"
      ? "primary"
      : isSaffron
        ? "saffron"
        : "olive";

  const showChapterProgress =
    resolution.showStats &&
    Boolean(completionSnapshot) &&
    completionSnapshot!.totalWords > 0 &&
    !completionSnapshot!.examPassed;

  const chapterPct = showChapterProgress
    ? computeVisibleProgressPct(completionSnapshot!.learnedWords, completionSnapshot!.totalWords)
    : 0;
  const unlearnedWords = showChapterProgress
    ? Math.max(0, completionSnapshot!.totalWords - completionSnapshot!.learnedWords)
    : 0;
  const remainingRounds = Math.ceil(unlearnedWords / LESSON_ROUND_WORDS);
  const chapterHint = showChapterProgress
    ? completionSnapshot!.needsRemediation || completionSnapshot!.isLocked
      ? undefined
      : remainingRounds === 0 && !["start_exam", "learn_letters"].includes(primaryAction.kind)
        ? undefined
        : formatChapterRoundMetaNl(
            completionSnapshot!.roundNumber,
            completionSnapshot!.totalRounds,
            "after_round",
            remainingRounds
          )
    : undefined;
  const allChapterWordsLearned =
    showChapterProgress && completionSnapshot!.learnedWords >= completionSnapshot!.totalWords;

  const finishedChapterWords =
    allChapterWordsLearned &&
    !completionSnapshot!.hasAttemptedExam &&
    ["start_exam", "learn_letters", "go_to_learn_path"].includes(primaryAction.kind);
  const { olive, fromPct } = useSessionCelebration({ sessionXp, finishedChapterWords });

  const renderBadgeIcon = () => {
    // Without stats no round was finished: the learner opened a lesson that was complete already.
    if (resolution.showStats) {
      return isEarned ? (
        <OliveCelebration {...olive} />
      ) : (
        <Leaf size={38} color={theme.oliveText} />
      );
    }
    if (primaryAction.kind === "start_exam") {
      return <ClipboardCheck size={38} color={theme.oliveText} />;
    }
    if (primaryAction.kind === "go_to_learn_path" && isOlive) {
      return <Award size={38} color={theme.oliveText} />;
    }
    if (primaryAction.kind === "start_remediation") {
      return <RotateCcw size={36} color={theme.primaryText} />;
    }
    if (primaryAction.kind === "resume_exam") {
      return <ClipboardCheck size={38} color={theme.saffronText} />;
    }
    return <Sparkles size={38} color={theme.oliveText} />;
  };

  const offersMissedWords = Boolean(missedWords?.openCount);
  // The confirmation takes the place of the daily goal, so the summary never grows.
  const buildStatusLines = () => {
    if (!missedWords?.practicedCount) {
      const recommended = completionSnapshot?.recommendedTitleNl;
      if (!recommended) {
        return buildSummaryStatusLines(activeToday, showChapterProgress ? daily : undefined);
      }
      const text = `Aangeraden in je leerpad: ${recommended}`;
      return [...buildSummaryStatusLines(activeToday), { icon: Route, text, reached: false }];
    }
    const text = `${formatMistakesNl(missedWords.practicedCount)} geoefend`;
    return [...buildSummaryStatusLines(activeToday), { icon: CircleCheck, text, reached: true }];
  };

  const showStatsRow = resolution.showStats && (!isSpeakingCatchUp || sessionXp > 0);

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={renderBadgeIcon()}
          title={resolution.titleNl}
          subtitle={resolution.subtitleNl}
          tone={heroTone}
          size="lg"
        />
      }
      stats={
        showStatsRow ? (
          <>
            <SummaryStatTile value={wordCount} label="Woorden" tone="olive" />
            {!isSpeakingCatchUp && (
              <SummaryStatTile value={`${accuracyPct}%`} label="Goed" tone="primary" />
            )}
            {(!isSpeakingCatchUp || sessionXp > 0) && (
              <SummaryStatTile value={`+${sessionXp}`} label="XP" tone="saffron" />
            )}
          </>
        ) : undefined
      }
      progress={
        resolution.showStats ? (
          showChapterProgress ? (
            <GoalProgressCard
              title="Hoofdstukvoortgang"
              meta={`${completionSnapshot!.learnedWords} / ${completionSnapshot!.totalWords} woorden`}
              progressPct={chapterPct}
              hint={chapterHint}
              tone={allChapterWordsLearned ? "olive" : "primary"}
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
        ) : undefined
      }
      statusLines={resolution.showStats ? buildStatusLines() : undefined}
      actions={
        <>
          <SuryoyeButton
            label={primaryAction.labelNl}
            variant={primaryVariant}
            disabled={isTransitioning}
            trailingIcon={ArrowRight}
            accessibilityLabel={primaryAction.labelNl}
            onPress={onPrimaryAction}
            style={styles.fullWidthBtn}
          />

          {offersMissedWords && (
            <SuryoyeButton
              label={formatPracticeMistakesNl(missedWords!.openCount)}
              variant="secondary"
              disabled={isTransitioning}
              accessibilityLabel={formatPracticeMistakesNl(missedWords!.openCount)}
              onPress={missedWords!.openPractice}
              style={styles.fullWidthBtn}
            />
          )}

          {secondaryAction && (
            <SuryoyeButton
              label={secondaryAction.labelNl}
              variant={offersMissedWords ? "ghost" : "secondary"}
              disabled={isTransitioning}
              accessibilityLabel={secondaryAction.labelNl}
              onPress={onSecondaryAction}
              style={styles.fullWidthBtn}
            />
          )}

          {resolution.offersPathExit && (
            <SuryoyeButton
              label="Terug naar leerpad"
              variant="ghost"
              disabled={isTransitioning}
              onPress={onExitToPath}
              style={styles.fullWidthBtn}
            />
          )}
        </>
      }
    />
  );
};

const styles = StyleSheet.create({
  fullWidthBtn: { width: "100%" },
});
