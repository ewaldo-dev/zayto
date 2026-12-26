import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Lock,
  ShieldAlert,
  Volume2,
  XCircle,
} from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { ExamTopBar } from "../exam/components/ExamTopBar";
import { useExamProctoring } from "../exam/hooks/useExamProctoring";
import {
  SCRIPT_EXAM_PILLAR_PASS_PCT,
  SCRIPT_PHASE_EXAM_KEY,
  SCRIPT_PLACEMENT_PILLAR_PASS_PCT,
  ScriptExamMode,
} from "./engine/scriptExamEngine";
import { useScriptExamController } from "./hooks/useScriptExamController";

export default function ScriptExamScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: ScriptExamMode = params.mode === "placement" ? "placement" : "phase";

  const ctrl = useScriptExamController(mode);
  const { isPrivacyShielded, isSplitScreenBlocked } = useExamProctoring({
    active: ctrl.isRunning,
    onReplaceCurrentQuestion: ctrl.replaceCurrentQuestion,
    onBackgroundStrike: ctrl.handleBackgroundStrike,
    onConfirmAbort: ctrl.confirmAbort,
  });

  if (ctrl.loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={styles.centerWrap}>
          <ActivityIndicator size="large" color={theme.primaryText} />
        </View>
      </SafeAreaView>
    );
  }

  if (ctrl.needsRemediationGate || ctrl.lockMessageNl) {
    const isRem = ctrl.needsRemediationGate;
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <View style={styles.centerWrap}>
          <View
            style={[
              styles.badgeCircle,
              { backgroundColor: isRem ? theme.terracottaSoft : theme.surface },
            ]}
          >
            <Lock size={30} color={isRem ? theme.terracottaText : theme.textMuted} />
          </View>
          <Text style={[styles.gateTitle, { color: theme.textPrimary }]}>
            {isRem ? "Eerst je fouten oefenen" : "Fasetoets vergrendeld"}
          </Text>
          <Text style={[styles.gateSub, { color: theme.textSecondary }]}>
            {isRem
              ? "Oefen eerst de 5 gemiste letters en klinkers uit je vorige poging om Fasetoets 1 opnieuw te starten."
              : ctrl.lockMessageNl}
          </Text>
          {isRem && (
            <Pressable
              onPress={() =>
                router.replace({
                  pathname: "/alphabet/lesson/[id]",
                  params: {
                    id: "script_01_letters_a",
                    mode: "remediation",
                    examKey: SCRIPT_PHASE_EXAM_KEY,
                  },
                })
              }
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.terracotta, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.onTerracotta }]}>
                Fouten oefenen (5 vragen)
              </Text>
              <ArrowRight size={17} color={theme.onTerracotta} />
            </Pressable>
          )}
          <Pressable
            onPress={() => navigateBackOrReplace(router, "/(tabs)/learn")}
            style={({ pressed }) => [
              styles.secondaryBtn,
              { borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
              Terug naar leerpad
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (ctrl.evaluation) {
    const ev = ctrl.evaluation;
    const isPlacement = mode === "placement";
    const pillarMin = isPlacement ? SCRIPT_PLACEMENT_PILLAR_PASS_PCT : SCRIPT_EXAM_PILLAR_PASS_PCT;

    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <ScrollView
          contentContainerStyle={styles.reportScroll}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.badgeCircle,
              { backgroundColor: ev.passed ? theme.oliveSoft : theme.primarySoft },
            ]}
          >
            {ev.passed ? (
              <Award size={36} color={theme.oliveText} />
            ) : (
              <XCircle size={36} color={theme.primaryText} />
            )}
          </View>

          <Text style={[styles.gateTitle, { color: theme.textPrimary }]}>
            {ev.passed
              ? isPlacement
                ? "Schrift aangetoond"
                : "Fasetoets 1 behaald"
              : isPlacement
                ? "Schrift nog niet aangetoond"
                : "Fasetoets 1 nog niet gehaald"}
          </Text>

          <Text style={[styles.gateSub, { color: theme.textSecondary }]}>
            {ctrl.abortReason
              ? ctrl.abortReason
              : ev.passed
                ? isPlacement
                  ? "Je hebt de plaatsingstoets gehaald. Deel 2: Basiscursus is nu voor je ontgrendeld."
                  : "Je hebt Fasetoets 1 gehaald. Deel 2: Basiscursus is nu voor je ontgrendeld."
                : isPlacement && ev.creditedLessonIds.length > 0
                  ? `Je hebt ${ev.creditedLessonIds.length} schriftles(sen) al vrijgespeeld. Rond de overige onderdelen af in Deel 1.`
                  : `Voor slagen is minimaal 80% totaal én ${pillarMin}% op elke pijler vereist.`}
          </Text>

          <View
            style={[
              styles.scoreCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <View style={styles.scoreHeader}>
              <Text style={[styles.scoreLabel, { color: theme.textSecondary }]}>Eindscore</Text>
              <Text
                style={[
                  styles.scoreBig,
                  { color: ev.passed ? theme.oliveText : theme.primaryText },
                ]}
              >
                {ev.totalPct}% ({ev.totalCorrect}/{ev.totalQuestions})
              </Text>
            </View>

            {ev.pillarScores.map((ps) => (
              <View key={ps.pillar} style={[styles.pillarRow, { borderTopColor: theme.border }]}>
                {ps.passed ? (
                  <CheckCircle2 size={16} color={theme.oliveText} />
                ) : (
                  <XCircle size={16} color={theme.errorText} />
                )}
                <Text style={[styles.pillarLabel, { color: theme.textPrimary }]}>{ps.label}</Text>
                <Text
                  style={[
                    styles.pillarPct,
                    { color: ps.passed ? theme.oliveText : theme.errorText },
                  ]}
                >
                  {ps.pct}% ({ps.correct}/{ps.total})
                </Text>
              </View>
            ))}
          </View>

          {ev.passed ? (
            <Pressable
              onPress={() => router.replace("/(tabs)/learn")}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.olive, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.onOlive }]}>
                Naar Deel 2: Basiscursus
              </Text>
              <ArrowRight size={17} color={theme.onOlive} />
            </Pressable>
          ) : !isPlacement ? (
            <Pressable
              onPress={() =>
                router.replace({
                  pathname: "/alphabet/lesson/[id]",
                  params: {
                    id: "script_01_letters_a",
                    mode: "remediation",
                    examKey: SCRIPT_PHASE_EXAM_KEY,
                  },
                })
              }
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.terracotta, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.onTerracotta }]}>
                Fouten oefenen voor herkansing
              </Text>
              <ArrowRight size={17} color={theme.onTerracotta} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.replace("/(tabs)/learn")}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>
                Verder met Deel 1: Het schrift
              </Text>
              <ArrowRight size={17} color={theme.onPrimary} />
            </Pressable>
          )}

          <Pressable
            onPress={() => router.replace("/(tabs)/learn")}
            style={({ pressed }) => [
              styles.secondaryBtn,
              { borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
              Terug naar leerpad
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const q = ctrl.currentQuestion;
  const totalQ = ctrl.questions.length;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ExamTopBar
        title={ctrl.examTitle}
        currentQuestion={ctrl.currentIndex + 1}
        totalQuestions={totalQ}
        remainingSec={ctrl.remainingSec}
        lowTimeThresholdSec={45}
        progressFillColor={theme.saffronIndicator}
        onAbort={ctrl.confirmAbort}
      />

      {ctrl.warningBanner && (
        <View
          style={[
            styles.warningBanner,
            { backgroundColor: theme.terracottaSoft, borderColor: theme.terracotta },
          ]}
        >
          <AlertTriangle size={16} color={theme.terracottaText} />
          <Text style={[styles.warningText, { color: theme.textPrimary }]}>
            {ctrl.warningBanner}
          </Text>
        </View>
      )}

      <ScrollView style={styles.stageScroll} contentContainerStyle={styles.stage}>
        {q && (
          <View style={styles.quizStage}>
            <View style={styles.promptWrap}>
              <Text style={[styles.promptTitle, { color: theme.textPrimary }]}>
                {q.promptTitleNl}
              </Text>
              {q.promptSerto && (
                <Text style={[styles.promptSerto, { color: theme.primaryText }]}>
                  {padSertoText(q.promptSerto)}
                </Text>
              )}
              {q.type === "audio_to_serto" && (q.audioUrl || q.audioAltUrl) && (
                <Pressable
                  onPress={ctrl.playQuestionAudio}
                  style={({ pressed }) => [
                    styles.audioBtn,
                    {
                      backgroundColor: theme.primarySoft,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Volume2 size={22} color={theme.primaryText} />
                  <Text style={[styles.audioBtnText, { color: theme.primaryText }]}>
                    Opnieuw afspelen
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={styles.optionsGrid}>
              {q.options.map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => ctrl.submitAnswer(opt.id)}
                  style={({ pressed }) => [
                    styles.optionCard,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      opt.isSerto ? styles.optionSerto : styles.optionLatin,
                      { color: theme.textPrimary },
                    ]}
                  >
                    {opt.isSerto ? padSertoText(opt.label) : opt.label}
                  </Text>
                  {opt.sublabel && (
                    <Text style={[styles.optionSub, { color: theme.textSecondary }]}>
                      {opt.sublabel}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {(isPrivacyShielded || isSplitScreenBlocked) && (
        <View style={[styles.shieldOverlay, { backgroundColor: theme.background }]}>
          <ShieldAlert size={40} color={theme.primaryText} />
          <Text style={[styles.gateTitle, { color: theme.textPrimary }]}>
            {isSplitScreenBlocked ? "Volledig scherm vereist" : "Toets gepauzeerd"}
          </Text>
          <Text style={[styles.gateSub, { color: theme.textSecondary }]}>
            {isSplitScreenBlocked
              ? "Sluit gesplitst scherm om door te gaan met de toets."
              : "Keer direct terug naar de toets om verder te gaan."}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  centerWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  reportScroll: {
    ...centeredContentStyle,
    alignItems: "center",
    padding: 22,
    gap: 12,
  },
  badgeCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  gateTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 21, textAlign: "center" },
  gateSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 340,
  },
  scoreCard: { width: "100%", borderRadius: 16, borderWidth: 1, padding: 14, marginVertical: 6 },
  scoreHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  scoreLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  scoreBig: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 18 },
  pillarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pillarLabel: { flex: 1, fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  pillarPct: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 20,
    width: "100%",
    maxWidth: 340,
  },
  primaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
  secondaryBtn: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
  },
  secondaryBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  warningText: { flex: 1, fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17 },
  stageScroll: {
    flex: 1,
    width: "100%",
  },
  stage: {
    ...centeredContentStyle,
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  quizStage: { width: "100%", alignItems: "center", gap: 18 },
  promptWrap: { alignItems: "center", gap: 8 },
  promptTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 18, textAlign: "center" },
  promptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 60,
    lineHeight: 88,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  audioBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 4,
  },
  audioBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  optionsGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  optionCard: {
    width: "48.5%",
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 82,
  },
  optionSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 38,
    lineHeight: 56,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  optionLatin: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, textAlign: "center" },
  optionSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 2,
    textAlign: "center",
  },
  shieldOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 12,
  },
});
