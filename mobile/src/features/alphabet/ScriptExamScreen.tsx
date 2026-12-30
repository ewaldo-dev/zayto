import { useCallback } from "react";
import { Keyboard, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowRight, Lock, XCircle } from "lucide-react-native";
import { EmptyStateView, OliveCelebration, ResultHero, SuryoyeButton } from "@suryoye-ui";
import { suraytAudio } from "../../engine/audio";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { ExamGateView } from "../exam/components/ExamGateView";
import { ExamReportLayout } from "../exam/components/ExamReportLayout";
import { ExamShieldOverlay } from "../exam/components/ExamShieldOverlay";
import { ExamTopBar } from "../exam/components/ExamTopBar";
import { ExamWarningBanner } from "../exam/components/ExamWarningBanner";
import { PillarScoreCard } from "../exam/components/PillarScoreCard";
import { useExamProctoring } from "../exam/hooks/useExamProctoring";
import { useExamCelebration } from "../post-session/hooks/useSessionCelebration";
import { ScriptQuizStage } from "../quiz/components/ScriptQuizStage";
import { useStoreReviewPrompt } from "../store-review/hooks/useStoreReviewPrompt";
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
  const { olive, hasRoomAbove } = useExamCelebration();

  useStoreReviewPrompt({
    eligible: mode === "phase" && Boolean(ctrl.evaluation?.passed),
    moment: "script_phase_exam_passed",
  });

  const handleShieldActivated = useCallback(() => {
    Keyboard.dismiss();
    suraytAudio.stop();
  }, []);

  const { isPrivacyShielded, isSplitScreenBlocked } = useExamProctoring({
    active: ctrl.isRunning,
    onReplaceCurrentQuestion: ctrl.replaceCurrentQuestion,
    onBackgroundStrike: ctrl.handleBackgroundStrike,
    onConfirmAbort: ctrl.confirmAbort,
    onShieldActivated: handleShieldActivated,
    onShieldDismissed: ctrl.handleShieldDismissed,
    onInitialSplitBlocked: ctrl.markPendingTimerReset,
  });

  const handleBackToLearn = useCallback(() => {
    navigateBackOrReplace(router, "/(tabs)/learn");
  }, [router]);

  const openRemediation = useCallback(() => {
    router.replace({
      pathname: "/alphabet/lesson/[id]",
      params: {
        id: "script_01_letters_a",
        mode: "remediation",
        examKey: SCRIPT_PHASE_EXAM_KEY,
      },
    });
  }, [router]);

  if (ctrl.needsRemediationGate) {
    return (
      <ExamGateView
        examTitle={ctrl.examTitle}
        title="Eerst je fouten oefenen"
        subtitle="Oefen eerst de 5 gemiste letters en klinkers uit je vorige poging om Fasetoets 1 opnieuw te starten."
        primaryLabel="Fouten oefenen (5 vragen)"
        backLabel="Terug naar leerpad"
        tone="terracotta"
        onStartRemediation={openRemediation}
        onBack={handleBackToLearn}
      />
    );
  }

  if (ctrl.lockMessageNl) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          icon={<Lock size={40} color={theme.textMuted} />}
          title="Fasetoets vergrendeld"
          message={ctrl.lockMessageNl}
          actionLabel="Terug naar leerpad"
          actionVariant="secondary"
          onAction={handleBackToLearn}
        />
      </SafeAreaView>
    );
  }

  if (ctrl.evaluation) {
    const ev = ctrl.evaluation;
    const isPlacement = mode === "placement";
    const pillarMin = isPlacement ? SCRIPT_PLACEMENT_PILLAR_PASS_PCT : SCRIPT_EXAM_PILLAR_PASS_PCT;

    const title = ev.passed
      ? isPlacement
        ? "Schrift aangetoond"
        : "Fasetoets 1 behaald"
      : isPlacement
        ? "Schrift nog niet aangetoond"
        : "Fasetoets 1 nog niet gehaald";

    const subtitle = ev.passed
      ? isPlacement
        ? "Je hebt de plaatsingstoets gehaald. Deel 2: Basiscursus is nu voor je ontgrendeld."
        : "Je hebt Fasetoets 1 gehaald. Deel 2: Basiscursus is nu voor je ontgrendeld."
      : isPlacement && ev.creditedLessonIds.length > 0
        ? `Je hebt ${ev.creditedLessonIds.length} schriftles(sen) al vrijgespeeld. Rond de overige onderdelen af in Deel 1.`
        : `Voor slagen is minimaal 80% totaal én ${pillarMin}% op elke pijler vereist.`;

    return (
      <ExamReportLayout
        hero={
          <ResultHero
            icon={
              ev.passed ? (
                <OliveCelebration {...olive} />
              ) : (
                <XCircle size={36} color={theme.primaryText} />
              )
            }
            title={title}
            subtitle={subtitle}
            tone={ev.passed ? "olive" : "primary"}
            size="md"
          />
        }
        hasRoomAbove={ev.passed && hasRoomAbove}
        abortReason={ctrl.abortReason}
        pillarScoreCard={
          <PillarScoreCard
            sectionLabel={`SCORE PER PIJLER (MIN. ${pillarMin}% PER PIJLER, 80% TOTAAL)`}
            headerSummary={{
              label: "Eindscore",
              value: `${ev.totalPct}% (${ev.totalCorrect}/${ev.totalQuestions})`,
              passed: ev.passed,
            }}
            pillarScores={ev.pillarScores}
          />
        }
        actions={
          <>
            {ev.passed ? (
              <SuryoyeButton
                label="Naar Deel 2: Basiscursus"
                variant="growth"
                trailingIcon={ArrowRight}
                onPress={() => router.replace("/(tabs)/learn")}
                style={styles.fullWidthBtn}
              />
            ) : !isPlacement ? (
              <SuryoyeButton
                label="Fouten oefenen voor herkansing"
                variant="terracotta"
                trailingIcon={ArrowRight}
                onPress={openRemediation}
                style={styles.fullWidthBtn}
              />
            ) : (
              <SuryoyeButton
                label="Verder met Deel 1: Het schrift"
                variant="primary"
                trailingIcon={ArrowRight}
                onPress={() => router.replace("/(tabs)/learn")}
                style={styles.fullWidthBtn}
              />
            )}

            <SuryoyeButton
              label="Terug naar leerpad"
              variant="secondary"
              onPress={() => router.replace("/(tabs)/learn")}
              style={styles.fullWidthBtn}
            />
          </>
        }
      />
    );
  }

  const q = ctrl.currentQuestion;
  if (!q) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView
          message="Kon deze toets niet laden."
          actionLabel="Terug naar leerpad"
          onAction={handleBackToLearn}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ExamTopBar
        title={ctrl.examTitle}
        currentQuestion={ctrl.currentIndex + 1}
        totalQuestions={ctrl.questions.length}
        startedAt={ctrl.startedAt}
        timeLimitSec={ctrl.timeLimitSec}
        active={ctrl.isRunning}
        leaveWarnings={ctrl.leaveWarnings}
        lowTimeThresholdSec={45}
        progressFillColor={theme.saffronIndicator}
        onAbort={ctrl.confirmAbort}
      />

      {ctrl.warningBanner && (
        <ExamWarningBanner
          message={ctrl.warningBanner}
          tone="warning"
          style={styles.warningBanner}
        />
      )}

      <ScrollView style={styles.stageScroll} contentContainerStyle={styles.stage}>
        <ScriptQuizStage
          question={q}
          selectedId={null}
          examMode
          onSelectOption={ctrl.submitAnswer}
          onPlayAudio={ctrl.playQuestionAudio}
        />
      </ScrollView>

      <ExamShieldOverlay
        isPrivacyShielded={isPrivacyShielded}
        isSplitScreenBlocked={isSplitScreenBlocked}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  fullWidthBtn: { width: "100%" },
  warningBanner: {
    marginHorizontal: 16,
    marginTop: 8,
  },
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
});
