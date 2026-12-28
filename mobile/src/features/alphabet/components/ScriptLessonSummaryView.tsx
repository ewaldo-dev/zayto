import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Award, BookOpen, CheckCircle2, RotateCcw } from "lucide-react-native";
import { ResultHero, SmoothProgressBar, SummaryStatTile, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import {
  SCRIPT_LESSONS,
  SCRIPT_PASS_THRESHOLD_PCT,
  ScriptLessonDefinition,
} from "../engine/scriptCurriculum";
import { ScriptLessonSummaryMeta } from "../hooks/useScriptLessonController";
import { useStoreReviewPrompt } from "../../store-review/hooks/useStoreReviewPrompt";

const LAST_SCRIPT_LESSON_ID = SCRIPT_LESSONS[SCRIPT_LESSONS.length - 1]?.id ?? null;

interface ScriptLessonSummaryViewProps {
  lessonId?: string;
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
  lessonId,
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
  const passedThisRun = summaryMeta.passed;
  const { scriptProgress, spokenCoverage } = summaryMeta;
  const showScriptProgress =
    !isRemediationMode && !isWeakMode && !isSpeakingCatchUpMode && Boolean(scriptProgress);
  const completedLessons = scriptProgress?.completedLessons ?? 0;
  const totalLessons = scriptProgress?.totalLessons ?? 0;
  const progressPct =
    totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;
  const allScriptLessonsDone = totalLessons > 0 && completedLessons >= totalLessons;

  useStoreReviewPrompt({
    eligible:
      !isRemediationMode &&
      !isWeakMode &&
      !isSpeakingCatchUpMode &&
      passedThisRun &&
      Boolean(lessonId) &&
      lessonId === LAST_SCRIPT_LESSON_ID &&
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
        <View
          style={[
            styles.progressCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.progressHeader}>
            <View style={styles.progressLeft}>
              {allScriptLessonsDone ? (
                <CheckCircle2 size={15} color={theme.oliveText} />
              ) : (
                <BookOpen size={15} color={theme.oliveText} />
              )}
              <Text style={[styles.progressTitle, { color: theme.textPrimary }]}>
                Voortgang schrift
              </Text>
            </View>
            <Text style={[styles.progressMeta, { color: theme.textSecondary }]}>
              {completedLessons} van {totalLessons} lessen
            </Text>
          </View>
          <SmoothProgressBar
            fullWidth
            progressPct={Math.max(progressPct, completedLessons > 0 ? 5 : 0)}
            trackColor={theme.surface}
            fillColor={theme.olive}
            height={7}
          />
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
    padding: 24,
    gap: 12,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginVertical: 4,
    width: "100%",
    maxWidth: 320,
  },
  progressCard: {
    width: "100%",
    maxWidth: 320,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginVertical: 4,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  progressLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  progressTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  progressMeta: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  actionBtn: {
    width: "100%",
    maxWidth: 320,
  },
});
