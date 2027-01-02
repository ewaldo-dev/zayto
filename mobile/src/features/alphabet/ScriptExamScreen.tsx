import { useCallback } from "react";
import { Keyboard, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowRight, XCircle } from "lucide-react-native";
import { EmptyStateView, OliveCelebration, ResultHero, SuryoyeButton } from "@suryoye-ui";
import { suraytAudio } from "../../engine/audio";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useRootBackFallback } from "../../hooks/useRootBackFallback";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { ExamGateView } from "../exam/components/ExamGateView";
import { ExamLevelChangeButton } from "../exam/components/ExamLevelChangeButton";
import { ExamReportLayout } from "../exam/components/ExamReportLayout";
import { ExamShieldOverlay } from "../exam/components/ExamShieldOverlay";
import { ExamTopBar } from "../exam/components/ExamTopBar";
import { ExamWarningBanner } from "../exam/components/ExamWarningBanner";
import { PillarScoreCard } from "../exam/components/PillarScoreCard";
import { useExamProctoring } from "../exam/hooks/useExamProctoring";
import {
  buildExamFailReasonNl,
  buildExamScoreRows,
  buildExamTotalRow,
} from "../exam/model/examResultModel";
import { useExamCelebration } from "../post-session/hooks/useSessionCelebration";
import { ScriptQuizStage } from "../quiz/components/ScriptQuizStage";
import { useStoreReviewPrompt } from "../store-review/hooks/useStoreReviewPrompt";
import { ScriptExamRouteCard } from "./components/ScriptExamRouteCard";
import { SCRIPT_PHASE_EXAM_KEY, ScriptExamMode } from "./engine/scriptExamEngine";
import { useScriptExamController } from "./hooks/useScriptExamController";
import { useScriptExamResultNavigation } from "./hooks/useScriptExamResultNavigation";
import { buildEarlyFailScoreRows, buildScriptExamResultCopyNl } from "./model/scriptExamEntryModel";
import { getScriptWording } from "../../engine/scriptWording";

export default function ScriptExamScreen({ mode }: { mode: ScriptExamMode }) {
  const theme = useSuryoyeTheme();
  const router = useRouter();

  const ctrl = useScriptExamController(mode);
  const olive = useExamCelebration(Boolean(ctrl.evaluation?.passed) && ctrl.outcomePersisted);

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

  // A running exam has its own back lock, which asks before it stops.
  useRootBackFallback(!ctrl.isRunning, handleBackToLearn);
  const leaveResult = useScriptExamResultNavigation(
    ctrl.outcomePersisted,
    Boolean(ctrl.evaluation?.passed)
  );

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

  const wording = getScriptWording();

  if (ctrl.needsRemediationGate) {
    return (
      <ExamGateView
        examTitle={ctrl.examTitle}
        title="Eerst je fouten oefenen"
        subtitle={`Oefen eerst de 5 gemiste letters en klinkers uit je vorige poging om ${wording.examInSentenceNl} opnieuw te starten.`}
        primaryLabel="Fouten oefenen (5 vragen)"
        backLabel="Terug naar leerpad"
        tone="terracotta"
        onStartRemediation={openRemediation}
        onBack={handleBackToLearn}
      />
    );
  }

  if (ctrl.evaluation) {
    const ev = ctrl.evaluation;
    const isFirstPass = ev.passed && !ctrl.isRepeat;
    const isEarlyFail = !ev.passed && mode === "placement";
    const isAborted = ctrl.abortReason !== null;
    const { lessonsDoneBefore, lessonsTotal } = ctrl;
    const rows = isEarlyFail
      ? buildEarlyFailScoreRows(ev.pillarScores, ctrl.completedLessonIds, isAborted, ctrl.examLevel)
      : buildExamScoreRows(ev.pillarScores);

    const copy = buildScriptExamResultCopyNl({
      mode,
      passed: ev.passed,
      isRepeat: ctrl.isRepeat,
      reasonNl: buildExamFailReasonNl(ev, ctrl.examLevel, isAborted),
      lessonsDoneBefore,
      lessonsTotal,
      hasTickedSection: rows.some((row) => row.state === "passed"),
      areAllLessonsDone: ctrl.areAllLessonsDone,
    });

    const scoreCard = (
      <PillarScoreCard total={buildExamTotalRow(ev, ctrl.examLevel, isAborted)} rows={rows} />
    );

    return (
      <ExamReportLayout
        hero={
          <>
            <ResultHero
              icon={
                ev.passed ? (
                  <OliveCelebration {...olive} />
                ) : (
                  <XCircle size={36} color={theme.primaryText} />
                )
              }
              title={copy.titleNl}
              subtitle={copy.subtitleNl}
              tone={ev.passed ? "olive" : "primary"}
              size="md"
            />
            {isFirstPass && (
              <ScriptExamRouteCard lessonsDone={lessonsDoneBefore} lessonsTotal={lessonsTotal} />
            )}
          </>
        }
        abortReason={ctrl.abortReason}
        // After a first pass the next step comes first; otherwise the score explains the result.
        pillarScoreCard={isFirstPass ? null : scoreCard}
        actions={
          isFirstPass ? (
            <>
              <SuryoyeButton
                label={wording.afterPassCtaNl}
                variant="growth"
                trailingIcon={ArrowRight}
                onPress={() => leaveResult("part_two")}
                style={styles.fullWidthBtn}
              />
              {lessonsDoneBefore < lessonsTotal && (
                <SuryoyeButton
                  label={wording.practisePartAnywayNl}
                  variant="secondary"
                  onPress={() => leaveResult("part_one")}
                  style={styles.fullWidthBtn}
                />
              )}
            </>
          ) : isEarlyFail ? (
            <SuryoyeButton
              label={
                ctrl.areAllLessonsDone
                  ? "Verder in het leerpad"
                  : lessonsDoneBefore > 0
                    ? `Verder met ${wording.partAfterMetNl}`
                    : `Start met ${wording.partAfterMetNl}`
              }
              variant="primary"
              trailingIcon={ArrowRight}
              onPress={() => leaveResult(ctrl.areAllLessonsDone ? "learn_path" : "part_one")}
              style={styles.fullWidthBtn}
            />
          ) : (
            <>
              {!ctrl.isRepeat && (
                <SuryoyeButton
                  label="Fouten oefenen voor herkansing"
                  variant="terracotta"
                  trailingIcon={ArrowRight}
                  onPress={openRemediation}
                  style={styles.fullWidthBtn}
                />
              )}
              <SuryoyeButton
                label="Terug naar leerpad"
                variant={ev.passed ? "growth" : "secondary"}
                onPress={() => leaveResult("learn_path")}
                style={styles.fullWidthBtn}
              />
              {ctrl.canChangeExamLevel && (
                <ExamLevelChangeButton
                  attemptLevel={ctrl.examLevel}
                  questionCount={ev.totalQuestions}
                />
              )}
            </>
          )
        }
      >
        {isFirstPass ? scoreCard : null}
      </ExamReportLayout>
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
