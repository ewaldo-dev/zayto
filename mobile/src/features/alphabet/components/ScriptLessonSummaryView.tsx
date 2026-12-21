import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Award, BookOpen, CheckCircle2, RotateCcw } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { SCRIPT_PASS_THRESHOLD_PCT, ScriptLessonDefinition } from "../engine/scriptCurriculum";
import { ScriptLessonSummaryMeta } from "../hooks/useScriptLessonController";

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
  const passedThisRun = summaryMeta.passed;
  const { scriptProgress, spokenCoverage } = summaryMeta;
  const showScriptProgress =
    !isRemediationMode && !isWeakMode && !isSpeakingCatchUpMode && Boolean(scriptProgress);
  const completedLessons = scriptProgress?.completedLessons ?? 0;
  const totalLessons = scriptProgress?.totalLessons ?? 0;
  const progressPct =
    totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;
  const allScriptLessonsDone = totalLessons > 0 && completedLessons >= totalLessons;

  return (
    <View style={styles.summaryWrap}>
      <View
        style={[
          styles.awardCircle,
          { backgroundColor: passedThisRun ? theme.oliveSoft : theme.goldSoft },
        ]}
      >
        <Award size={36} color={passedThisRun ? theme.oliveText : theme.saffronText} />
      </View>
      <Text style={[styles.summaryTitle, { color: theme.textPrimary }]}>
        {isSpeakingCatchUpMode
          ? "Uitspraak bijgewerkt"
          : isRemediationMode
            ? "Fouten geoefend"
            : isWeakMode
              ? "Zwakke tekens geoefend"
              : passedThisRun
                ? "Schriftles behaald"
                : "Bijna behaald"}
      </Text>
      <Text style={[styles.summarySub, { color: theme.textSecondary }]}>
        {isSpeakingCatchUpMode
          ? `Je hebt nu ${spokenCoverage?.spoken ?? 0} van de ${spokenCoverage?.total ?? 0} schriftklanken hardop geoefend.`
          : isRemediationMode
            ? "Fasetoets 1: Het schrift staat weer open voor een nieuwe poging."
            : isWeakMode
              ? "Je schrift-SRS is bijgewerkt op basis van deze oefenronde."
              : passedThisRun
                ? `Je herkent de tekens van "${lessonTitleNl}".`
                : `Behaal minimaal ${SCRIPT_PASS_THRESHOLD_PCT}% om deze schriftles af te ronden.`}
      </Text>

      <View style={styles.statsRow}>
        {!isSpeakingCatchUpMode && (
          <View
            style={[
              styles.statCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.statVal, { color: theme.textPrimary }]}>
              {summaryMeta.accuracyPct}%
            </Text>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>Score</Text>
          </View>
        )}
        <View
          style={[
            styles.statCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.statVal, { color: theme.oliveText }]}>+{summaryMeta.earnedXp}</Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>XP</Text>
        </View>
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
          <View style={[styles.progressTrack, { backgroundColor: theme.surface }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.max(progressPct, completedLessons > 0 ? 5 : 0)}%`,
                  backgroundColor: theme.olive,
                },
              ]}
            />
          </View>
        </View>
      )}

      {isSpeakingCatchUpMode ? (
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.primaryBtnText}>Klaar</Text>
          <ArrowRight size={16} color="#FFFFFF" />
        </Pressable>
      ) : isRemediationMode ? (
        <Pressable
          onPress={onStartPhaseExam}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.saffron, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: theme.onSaffron }]}>
            Start fasetoets 1: Het schrift
          </Text>
          <ArrowRight size={16} color={theme.onSaffron} />
        </Pressable>
      ) : isWeakMode ? (
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.olive, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.primaryBtnText}>Terug naar voortgang</Text>
          <ArrowRight size={16} color={theme.onOlive} />
        </Pressable>
      ) : passedThisRun && nextScriptLesson ? (
        <Pressable
          onPress={() => onOpenNextLesson(nextScriptLesson.id)}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.primaryBtnText}>Volgende: {nextScriptLesson.dashboardTitleNl}</Text>
          <ArrowRight size={16} color={theme.onPrimary} />
        </Pressable>
      ) : passedThisRun ? (
        <Pressable
          onPress={onStartPhaseExam}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.saffron, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: theme.onSaffron }]}>
            Start fasetoets 1: Het schrift
          </Text>
          <ArrowRight size={16} color={theme.onSaffron} />
        </Pressable>
      ) : (
        <Pressable
          onPress={onRestart}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <RotateCcw size={16} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Opnieuw proberen</Text>
        </Pressable>
      )}

      {!isSpeakingCatchUpMode && (
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [
            styles.secondaryBtn,
            { borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
            Terug naar leerpad
          </Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  summaryWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 12,
  },
  awardCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 22 },
  summarySub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, textAlign: "center" },
  statsRow: { flexDirection: "row", gap: 12, marginVertical: 4 },
  statCard: {
    minWidth: 110,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  statVal: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 22 },
  statLabel: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, marginTop: 2 },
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
  progressTrack: { height: 7, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 20,
    width: "100%",
    maxWidth: 320,
  },
  primaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, color: "#FFFFFF" },
  secondaryBtn: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: "100%",
    maxWidth: 320,
    alignItems: "center",
  },
  secondaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
});
