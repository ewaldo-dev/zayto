import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, Award, ClipboardCheck, Flame, RotateCcw, Sparkles } from "lucide-react-native";
import {
  GoalProgressCard,
  ResultHero,
  ResultHeroTone,
  SummaryStatTile,
  SuryoyeButton,
  SuryoyeButtonVariant,
} from "@suryoye-ui";
import {
  computeVisibleProgressPct,
  formatChapterRoundMetaNl,
  formatDailyGoalProgressNl,
} from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  LessonCompletionResolution,
  LessonCompletionSnapshot,
} from "../model/lessonCompletionModel";

interface LessonSummaryViewProps {
  resolution: LessonCompletionResolution;
  completionSnapshot?: LessonCompletionSnapshot | null;
  wordCount: number;
  accuracy: number;
  sessionXp: number;
  isTransitioning?: boolean;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

export const LessonSummaryView: React.FC<LessonSummaryViewProps> = ({
  resolution,
  completionSnapshot = null,
  wordCount,
  accuracy,
  sessionXp,
  isTransitioning = false,
  onPrimaryAction,
  onSecondaryAction,
}) => {
  const theme = useSuryoyeTheme();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const { primaryAction, secondaryAction } = resolution;

  const isSaffron = primaryAction.tone === "saffron";
  const isOlive = primaryAction.tone === "olive";
  const primaryVariant: SuryoyeButtonVariant = isSaffron
    ? "saffron"
    : isOlive
      ? "growth"
      : "primary";
  const primaryInk = isTransitioning
    ? theme.disabledText
    : isSaffron
      ? theme.onSaffron
      : isOlive
        ? theme.onOlive
        : theme.onPrimary;

  const heroTone: ResultHeroTone =
    primaryAction.kind === "start_remediation" ? "primary" : isSaffron ? "saffron" : "olive";

  const showChapterProgress =
    resolution.showStats &&
    Boolean(completionSnapshot) &&
    completionSnapshot!.totalWords > 0 &&
    !completionSnapshot!.examPassed;

  const chapterPct = showChapterProgress
    ? computeVisibleProgressPct(completionSnapshot!.learnedWords, completionSnapshot!.totalWords)
    : 0;
  const chapterHint = showChapterProgress
    ? formatChapterRoundMetaNl(
        completionSnapshot!.roundNumber,
        completionSnapshot!.totalRounds,
        "after_round"
      )
    : undefined;
  const allChapterWordsLearned =
    showChapterProgress && completionSnapshot!.learnedWords >= completionSnapshot!.totalWords;

  const renderBadgeIcon = () => {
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

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.completeWrapper}>
        <ResultHero
          icon={renderBadgeIcon()}
          title={resolution.titleNl}
          subtitle={resolution.subtitleNl}
          tone={heroTone}
          size="lg"
          style={styles.hero}
        />

        {resolution.showStats && (
          <View style={styles.summaryRow}>
            <SummaryStatTile value={wordCount} label="Woorden" tone="olive" />
            <SummaryStatTile value={`${accuracy}%`} label="Goed" tone="primary" />
            <SummaryStatTile value={`+${sessionXp}`} label="XP" tone="saffron" />
          </View>
        )}

        {resolution.showStats && (
          <View style={styles.progressWrap}>
            {showChapterProgress ? (
              <>
                <GoalProgressCard
                  title="Hoofdstukvoortgang"
                  meta={`${completionSnapshot!.learnedWords} / ${completionSnapshot!.totalWords} woorden`}
                  progressPct={chapterPct}
                  hint={chapterHint}
                  tone={allChapterWordsLearned ? "olive" : "primary"}
                />
                {daily.todayXp > 0 && (
                  <View style={styles.dailyInlineRow}>
                    <Flame
                      size={14}
                      color={daily.reached ? theme.oliveText : theme.saffronText}
                    />
                    <Text style={[styles.dailyInlineText, { color: theme.textSecondary }]}>
                      {daily.compactInlineNl}
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <GoalProgressCard
                title="Dagdoel"
                meta={daily.metaNl}
                progressPct={daily.pct}
                hint={daily.hintNl}
                tone={daily.reached ? "olive" : "saffron"}
              />
            )}
          </View>
        )}

        <View style={styles.completeActions}>
          <SuryoyeButton
            label={primaryAction.labelNl}
            variant={primaryVariant}
            disabled={isTransitioning}
            trailingIcon={<ArrowRight size={18} color={primaryInk} />}
            accessibilityLabel={primaryAction.labelNl}
            onPress={onPrimaryAction}
            style={styles.fullWidthBtn}
          />

          {secondaryAction && (
            <SuryoyeButton
              label={secondaryAction.labelNl}
              variant="secondary"
              disabled={isTransitioning}
              accessibilityLabel={secondaryAction.labelNl}
              onPress={onSecondaryAction}
              style={styles.fullWidthBtn}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  completeWrapper: {
    flexGrow: 1,
    ...centeredContentStyle,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  hero: {
    marginBottom: 18,
  },
  summaryRow: { flexDirection: "row", gap: 10, width: "100%", marginBottom: 14 },
  progressWrap: {
    width: "100%",
    gap: 8,
    marginBottom: 20,
  },
  dailyInlineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  dailyInlineText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
  },
  completeActions: { width: "100%", gap: 10 },
  fullWidthBtn: { width: "100%" },
});
