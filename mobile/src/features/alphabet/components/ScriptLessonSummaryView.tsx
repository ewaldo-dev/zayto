import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight, Award, Mic, RotateCcw } from "lucide-react-native";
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
  onPracticeDeferred?: () => void;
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
  onPracticeDeferred,
  onRestart,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const passedThisRun = summaryMeta.accuracyPct >= SCRIPT_PASS_THRESHOLD_PCT;
  const { spokenCountThisRun, deferredCountThisRun, totalSpokenCoverage } = summaryMeta;
  const showSpeakingMeta =
    spokenCountThisRun > 0 || deferredCountThisRun > 0 || isSpeakingCatchUpMode;

  return (
    <View style={styles.summaryWrap}>
      <View
        style={[
          styles.awardCircle,
          { backgroundColor: passedThisRun ? theme.oliveSoft : theme.goldSoft },
        ]}
      >
        <Award size={36} color={passedThisRun ? theme.olive : theme.saffron} />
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
          ? `Je hebt nu ${totalSpokenCoverage.spoken} van de ${totalSpokenCoverage.total} schriftklanken hardop geoefend.`
          : isRemediationMode
            ? "Fasetoets 1: Het Schrift staat weer open voor een nieuwe poging."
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
          <Text style={[styles.statVal, { color: theme.olive }]}>+{summaryMeta.earnedXp}</Text>
          <Text style={[styles.statLabel, { color: theme.textMuted }]}>XP</Text>
        </View>
      </View>

      {showSpeakingMeta && (
        <View
          style={[
            styles.speakSummaryCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Mic size={16} color={theme.primary} />
          <View style={styles.speakSummaryCopy}>
            <Text style={[styles.speakSummaryTitle, { color: theme.textPrimary }]}>
              Uitspraak: {spokenCountThisRun} tekens gesproken
              {deferredCountThisRun > 0 ? `, ${deferredCountThisRun} bewaard voor later` : ""}
            </Text>
            <Text style={[styles.speakSummarySub, { color: theme.textSecondary }]}>
              Totaal in Deel 1: {totalSpokenCoverage.spoken}/{totalSpokenCoverage.total} tekens
              gesproken
            </Text>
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
          <Text style={[styles.primaryBtnText, { color: "#231F1C" }]}>
            Start Fasetoets 1: Het Schrift
          </Text>
          <ArrowRight size={16} color="#231F1C" />
        </Pressable>
      ) : isWeakMode ? (
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.olive, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.primaryBtnText}>Terug naar Voortgang</Text>
          <ArrowRight size={16} color="#FFFFFF" />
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
          <ArrowRight size={16} color="#FFFFFF" />
        </Pressable>
      ) : passedThisRun ? (
        <Pressable
          onPress={onStartPhaseExam}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.saffron, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[styles.primaryBtnText, { color: "#231F1C" }]}>
            Start Fasetoets 1: Het Schrift
          </Text>
          <ArrowRight size={16} color="#231F1C" />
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

      {onPracticeDeferred &&
        !isSpeakingCatchUpMode &&
        (deferredCountThisRun > 0 || totalSpokenCoverage.spoken < totalSpokenCoverage.total) && (
          <Pressable
            onPress={onPracticeDeferred}
            style={({ pressed }) => [
              styles.secondaryBtn,
              { borderColor: theme.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.primary }]}>
              {deferredCountThisRun > 0
                ? "Haal openstaande klanken nu in"
                : "Spreek meer klanken hardop"}
            </Text>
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
            Terug naar Leerpad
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
  speakSummaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
    maxWidth: 320,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  speakSummaryCopy: { flex: 1, gap: 2 },
  speakSummaryTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  speakSummarySub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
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
