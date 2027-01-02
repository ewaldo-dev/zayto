import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { EmptyStateView, SessionTopBar } from "@suryoye-ui";
import { computeUniqueStepProgressPct } from "../../core/progress/goalGradientModel";
import { useLeaveSession } from "../../hooks/useLeaveSession";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { claimPostSessionOffer } from "../post-session/engine/postSessionOfferEngine";
import { SessionUnsavedView } from "../post-session/components/SessionUnsavedView";
import { buildPostSessionOfferHref } from "../post-session/engine/postSessionOfferRoute";
import { WritingExerciseStep } from "../writing/components/WritingExerciseStep";
import { buildLetterTarget } from "../writing/engine/writingTargetBuilder";
import { ScriptQuizStage } from "../quiz/components/ScriptQuizStage";
import { SessionMutedPill, SessionSoundPill } from "../quiz/components/SessionTopBarPills";
import { ScriptIntroCardView } from "./components/ScriptIntroCardView";
import { ScriptLessonBottomDock } from "./components/ScriptLessonBottomDock";
import { ScriptLessonBriefingView } from "./components/ScriptLessonBriefingView";
import { ScriptLessonSummaryView } from "./components/ScriptLessonSummaryView";
import { ScriptRoundSummaryView } from "./components/ScriptRoundSummaryView";
import { ScriptSpeakStage } from "./components/ScriptSpeakStage";
import { useScriptLessonController } from "./hooks/useScriptLessonController";

/**
 * Calm, learner-paced script lesson screen with pre-lesson briefing,
 * safely scrollable stage (preventing header collisions on compact phones),
 * segmented phase progress, 1-tap alphabet overview access, and intro back-browsing.
 */
export default function ScriptLessonScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { id, round, mode, examKey, itemId, skipBriefing } = useLocalSearchParams<{
    id: string;
    round?: string;
    mode?: string;
    examKey?: string;
    itemId?: string;
    skipBriefing?: string;
  }>();

  const ctrl = useScriptLessonController({
    id,
    round: Number(round) || undefined,
    mode,
    examKey,
    itemId,
    skipBriefing: skipBriefing === "1",
  });
  const [isDrawing, setIsDrawing] = useState(false);
  const isLeavingSummaryRef = useRef(false);

  useEffect(() => {
    isLeavingSummaryRef.current = false;
  }, [id, ctrl.summaryMeta]);

  /** A second tap during the transition would replace the screen that is just opening. */
  const leaveSummaryOnce = (navigate: () => void) => {
    if (isLeavingSummaryRef.current) return;
    isLeavingSummaryRef.current = true;
    navigate();
  };

  const activeWritePrompt = ctrl.activeStep?.kind === "write" ? ctrl.activeStep.prompt : null;
  const activeWriteTarget = useMemo(() => {
    if (!activeWritePrompt) return null;
    return buildLetterTarget(activeWritePrompt.sertoGlyph, {
      form: activeWritePrompt.contextualForm,
    });
  }, [activeWritePrompt]);

  const progressPct = computeUniqueStepProgressPct(ctrl.resolvedStepCount, ctrl.initialStepCount);

  const handleExit = () => {
    navigateBackOrReplace(router, "/(tabs)/learn");
  };

  const exitTitle =
    ctrl.isRemediationMode || ctrl.isWeakMode || ctrl.isSpeakingCatchUpMode
      ? "Oefening stoppen?"
      : "Les stoppen?";

  const exitMessage = ctrl.isRemediationMode
    ? "Als je nu stopt, blijft het fouten oefenen voor de toets openstaan en begin je de volgende keer opnieuw."
    : ctrl.isWeakMode
      ? "Als je nu stopt, sluit deze oefenronde af. Je beantwoorde tekens blijven wel bewaard voor je voortgang."
      : ctrl.isSpeakingCatchUpMode
        ? "Je ingesproken tekens blijven bewaard. Je kunt de rest later verder oefenen."
        : "Als je nu stopt, begin je de volgende keer weer bij het begin van deze les. Je beantwoorde vragen blijven wel bewaard voor je voortgang.";

  const leaveSession = useLeaveSession(
    ctrl.hasSessionProgress ? ctrl.sessionSoFar : null,
    handleExit
  );
  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasSessionProgress,
    title: exitTitle,
    message: exitMessage,
    onConfirmExit: leaveSession,
  });

  if (!ctrl.deck) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView message="Schriftles niet gevonden." onAction={handleExit} />
      </SafeAreaView>
    );
  }

  if (ctrl.summaryMeta && !ctrl.summaryMeta.isSaved) {
    return (
      <SessionUnsavedView
        isSaving={ctrl.isSaving}
        onRetry={ctrl.retrySave}
        onLeave={() => leaveSummaryOnce(handleExit)}
      />
    );
  }

  const leaveToPath = () =>
    leaveSummaryOnce(() => {
      const offer = claimPostSessionOffer();
      if (offer) router.replace(buildPostSessionOfferHref(offer, { exitTo: "learn" }));
      else handleExit();
    });

  if (ctrl.summaryMeta && ctrl.deck.round) {
    const next = ctrl.summaryMeta.roundOutcome?.next;
    return (
      <ScriptRoundSummaryView
        summaryMeta={ctrl.summaryMeta}
        signs={ctrl.deck.introCards}
        onNext={() => leaveSummaryOnce(() => (next ? router.replace(next.href) : handleExit()))}
        onRestart={ctrl.handleRestart}
        onBack={leaveToPath}
      />
    );
  }

  if (ctrl.summaryMeta) {
    return (
      <ScriptLessonSummaryView
        lessonTitleNl={ctrl.deck.lesson.dashboardTitleNl}
        summaryMeta={ctrl.summaryMeta}
        isRemediationMode={ctrl.isRemediationMode}
        isWeakMode={ctrl.isWeakMode}
        isSpeakingCatchUpMode={ctrl.isSpeakingCatchUpMode}
        nextScriptLesson={ctrl.nextScriptLesson}
        onStartPhaseExam={() => leaveSummaryOnce(() => router.replace("/alphabet/exam"))}
        onOpenNextLesson={(nextId) =>
          leaveSummaryOnce(() => {
            const offer = claimPostSessionOffer();
            router.replace(
              offer
                ? buildPostSessionOfferHref(offer, { nextScriptLessonId: nextId })
                : { pathname: "/alphabet/lesson/[id]", params: { id: nextId } }
            );
          })
        }
        onRestart={ctrl.handleRestart}
        onBack={leaveToPath}
      />
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      {/* 1. Calm Session Top Bar: Back + Smooth Animated Bar + Silent Toggle + Wrapping Mute Strip */}
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <SessionTopBar
            progressPct={progressPct}
            onClose={exitGuard.requestExit}
            closeIcon="back"
            closeAccessibilityLabel="Sluiten"
            rightSlot={
              <SessionSoundPill silentMode={ctrl.silentMode} onToggle={ctrl.toggleSilent} />
            }
            statusStrip={
              (!ctrl.showBriefing && ctrl.sessionSpeakingMuted && !ctrl.silentMode) ||
              (!ctrl.showBriefing && ctrl.writingMutedForSession) ? (
                <>
                  {!ctrl.showBriefing && ctrl.sessionSpeakingMuted && !ctrl.silentMode && (
                    <SessionMutedPill
                      channel="speaking"
                      onUnmute={ctrl.handleUnmuteSpeakingSession}
                    />
                  )}
                  {!ctrl.showBriefing && ctrl.writingMutedForSession && (
                    <SessionMutedPill
                      channel="writing"
                      onUnmute={ctrl.handleUnmuteWritingSession}
                    />
                  )}
                </>
              ) : undefined
            }
          />
        </View>
      </View>

      {/* 2. Briefing OR Safely Scrollable Lesson Stage */}
      {ctrl.showBriefing ? (
        <ScriptLessonBriefingView
          lesson={ctrl.deck.lesson}
          introCards={ctrl.deck.introCards}
          silentMode={ctrl.silentMode}
          autoPlayAudio={ctrl.autoPlayAudio}
          speakingMode={ctrl.speakingMode}
          totalTargetCount={ctrl.deck.introCards.length}
          hasSpeakingSupport={ctrl.hasSpeakingSupport}
          onToggleSilent={ctrl.toggleSilent}
          onToggleAutoPlay={ctrl.toggleAutoPlay}
          onSelectSpeakingMode={ctrl.selectSpeakingMode}
          onStart={ctrl.handleStartFromBriefing}
        />
      ) : (
        <>
          <ScrollView
            style={styles.stageScroll}
            contentContainerStyle={styles.stageContent}
            showsVerticalScrollIndicator={false}
            scrollEnabled={!isDrawing}
          >
            {ctrl.activeStep?.kind === "intro" ? (
              <ScriptIntroCardView
                card={ctrl.activeStep.card}
                joiningIndex={ctrl.joiningIndex}
                visitedJoiningIndices={ctrl.visitedJoiningIndices}
                onSelectJoiningIndex={ctrl.handleSelectJoiningIndex}
              />
            ) : ctrl.activeStep?.kind === "quiz" ? (
              <ScriptQuizStage
                question={ctrl.activeStep.question}
                isRetry={ctrl.activeStep.isRetry}
                selectedId={ctrl.selectedId}
                onSelectOption={ctrl.handleSelectOption}
                onPlayAudio={ctrl.handleReplayQuestionAudio}
              />
            ) : ctrl.activeStep?.kind === "speak" ? (
              <ScriptSpeakStage
                key={ctrl.activeStep.prompt.id}
                prompt={ctrl.activeStep.prompt}
                silentMode={ctrl.silentMode || ctrl.sessionSpeakingMuted}
                silentCheck={ctrl.activeSilentCheck}
                spokenCountThisRun={ctrl.spokenCountThisRun}
                onCheckAnswered={ctrl.handleCheckAnswered}
                onComplete={ctrl.handleCompleteSpeakStep}
                onMuteSpeakingSession={ctrl.handleMuteSpeakingSession}
                onUnmuteSpeakingSession={ctrl.handleUnmuteSpeakingSession}
              />
            ) : activeWritePrompt && activeWriteTarget ? (
              <WritingExerciseStep
                key={activeWritePrompt.id}
                target={activeWriteTarget}
                stage={activeWritePrompt.stage}
                promptTitleNl={activeWritePrompt.titleNl}
                promptSubtitleNl={activeWritePrompt.subtitleNl}
                audioItemId={activeWritePrompt.itemId}
                audioUrl={activeWritePrompt.audioUrl}
                audioAltUrl={activeWritePrompt.audioAltUrl}
                silentMode={ctrl.silentMode}
                onCheckAnswered={ctrl.handleCheckAnswered}
                onComplete={ctrl.handleCompleteWriteStep}
                onSkipWritingSession={ctrl.handleSkipWritingSession}
                onDrawingStateChange={setIsDrawing}
              />
            ) : null}
          </ScrollView>

          {/* 3. Fixed Bottom Action Dock */}
          {(ctrl.activeStep?.kind === "intro" || ctrl.activeStep?.kind === "quiz") && (
            <ScriptLessonBottomDock
              kind={ctrl.activeStep.kind}
              canGoBackIntro={ctrl.canGoBackIntro}
              introCtaLabel={ctrl.introCtaLabel}
              introCtaIsJoiningStep={ctrl.introCtaIsJoiningStep}
              selectedId={ctrl.selectedId}
              correctOptionId={
                ctrl.activeStep.kind === "quiz"
                  ? ctrl.activeStep.question.correctOptionId
                  : undefined
              }
              explanationNl={
                ctrl.activeStep.kind === "quiz" ? ctrl.activeStep.question.explanationNl : undefined
              }
              isLastStep={ctrl.stepIndex + 1 >= ctrl.queue.length}
              onStepBack={ctrl.handleStepBack}
              onAdvance={ctrl.handleAdvance}
            />
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topBarInner: centeredContentStyle,
  stageScroll: { flex: 1 },
  stageContent: {
    ...centeredContentStyle,
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
});
