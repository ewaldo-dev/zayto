import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Award, Flame, RotateCcw } from "lucide-react-native";
import { GoalProgressCard, ResultHero, SummaryStatTile, SuryoyeButton } from "@suryoye-ui";
import {
  computeVisibleProgressPct,
  formatDailyGoalProgressNl,
  formatMilestoneProximityNl,
} from "../../../core/progress/goalGradientModel";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { SCRIPT_PASS_THRESHOLD_PCT, ScriptLessonDefinition } from "../engine/scriptCurriculum";
import { ScriptLessonSummaryMeta } from "../hooks/useScriptLessonController";
import { useStoreReviewPrompt } from "../../store-review/hooks/useStoreReviewPrompt";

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
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const passedThisRun = summaryMeta.passed;
  const { scriptProgress, spokenCoverage } = summaryMeta;
  const showScriptProgress =
    !isRemediationMode && !isWeakMode && !isSpeakingCatchUpMode && Boolean(scriptProgress);
  const completedLessons = scriptProgress?.completedLessons ?? 0;
  const totalLessons = scriptProgress?.totalLessons ?? 0;
  const progressPct = computeVisibleProgressPct(completedLessons, totalLessons);
  const scriptHint = formatMilestoneProximityNl(
    completedLessons,
    totalLessons,
    "les",
    "lessen",
    "Fasetoets 1"
  );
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
    ? "Uitspraak bijgewerkt"
    : isRemediationMode
      ? "Fouten geoefend"
      : isWeakMode
        ? "Zwakke tekens geoefend"
        : passedThisRun
          ? "Schriftles behaald"
          : "Bijna behaald";

  const subtitle = isSpeakingCatchUpMode
    ? `Je hebt nu ${spokenCoverage?.spoken ?? 0} van de ${spokenCoverage?.total ?? 0} schriftklanken hardop geoefend.`
    : isRemediationMode
      ? "Fasetoets 1: Het schrift staat weer open voor een nieuwe poging."
      : isWeakMode
        ? "Je schrift-SRS is bijgewerkt op basis van deze oefenronde."
        : passedThisRun
          ? `Je herkent de tekens van "${lessonTitleNl}".`
          : `Behaal minimaal ${SCRIPT_PASS_THRESHOLD_PCT}% om deze schriftles af te ronden.`;

  return (
    <ScrollView contentContainerStyle={styles.summaryWrap}>
      <ResultHero
        icon={<Award size={36} color={passedThisRun ? theme.oliveText : theme.saffronText} />}
        title={title}
        subtitle={subtitle}
        tone={passedThisRun ? "olive" : "saffron"}
        size="md"
      />

      <View style={styles.statsRow}>
        {!isSpeakingCatchUpMode && (
          <SummaryStatTile value={`${summaryMeta.accuracyPct}%`} label="Score" tone="neutral" />
        )}
        <SummaryStatTile value={`+${summaryMeta.earnedXp}`} label="XP" tone="olive" />
      </View>

      {showScriptProgress && (
        <View style={styles.progressWrap}>
          <GoalProgressCard
            title="Voortgang schrift"
            meta={`${completedLessons} van ${totalLessons} lessen`}
            progressPct={progressPct}
            hint={scriptHint}
            tone="olive"
          />
          {daily.todayXp > 0 && (
            <View style={styles.dailyInlineRow}>
              <Flame size={14} color={daily.reached ? theme.oliveText : theme.saffronText} />
              <Text style={[styles.dailyInlineText, { color: theme.textSecondary }]}>
                {daily.compactInlineNl}
              </Text>
            </View>
          )}
        </View>
      )}

      {isSpeakingCatchUpMode ? (
        <SuryoyeButton
          label="Klaar"
          variant="primary"
          trailingIcon={<ArrowRight size={16} color={theme.onPrimary} />}
          onPress={onBack}
          style={styles.actionBtn}
        />
      ) : isRemediationMode ? (
        <SuryoyeButton
          label="Start fasetoets 1: Het schrift"
          variant="saffron"
          trailingIcon={<ArrowRight size={16} color={theme.onSaffron} />}
          onPress={onStartPhaseExam}
          style={styles.actionBtn}
        />
      ) : isWeakMode ? (
        <SuryoyeButton
          label="Terug naar voortgang"
          variant="growth"
          trailingIcon={<ArrowRight size={16} color={theme.onOlive} />}
          onPress={onBack}
          style={styles.actionBtn}
        />
      ) : passedThisRun && nextScriptLesson ? (
        <SuryoyeButton
          label={`Volgende: ${nextScriptLesson.dashboardTitleNl}`}
          variant="primary"
          trailingIcon={<ArrowRight size={16} color={theme.onPrimary} />}
          onPress={() => onOpenNextLesson(nextScriptLesson.id)}
          style={styles.actionBtn}
        />
      ) : passedThisRun ? (
        <SuryoyeButton
          label="Start fasetoets 1: Het schrift"
          variant="saffron"
          trailingIcon={<ArrowRight size={16} color={theme.onSaffron} />}
          onPress={onStartPhaseExam}
          style={styles.actionBtn}
        />
      ) : (
        <SuryoyeButton
          label="Opnieuw proberen"
          variant="primary"
          icon={<RotateCcw size={16} color={theme.onPrimary} />}
          onPress={onRestart}
          style={styles.actionBtn}
        />
      )}

      {!isSpeakingCatchUpMode && (
        <SuryoyeButton
          label="Terug naar leerpad"
          variant="secondary"
          onPress={onBack}
          style={styles.actionBtn}
        />
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  summaryWrap: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    gap: 12,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginVertical: 2,
    width: "100%",
    maxWidth: 320,
  },
  progressWrap: {
    width: "100%",
    maxWidth: 320,
    gap: 8,
    marginVertical: 2,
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
  actionBtn: {
    width: "100%",
    maxWidth: 320,
  },
});
