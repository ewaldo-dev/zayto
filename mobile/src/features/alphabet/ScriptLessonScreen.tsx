import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MicOff, PenOff, Volume2, VolumeX } from "lucide-react-native";
import { EmptyStateView, Pill, SessionTopBar } from "@suryoye-ui";
import { computeUniqueStepProgressPct } from "../../core/progress/goalGradientModel";
import { SILENT_MODE_LABEL_NL } from "../../core/config/learningPreferencesCopy";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { claimPostSessionOffer } from "../post-session/engine/postSessionOfferEngine";
import { WritingExerciseStep } from "../writing/components/WritingExerciseStep";
import { buildLetterTarget } from "../writing/engine/writingTargetBuilder";
import { ScriptQuizStage } from "../quiz/components/ScriptQuizStage";
import { ScriptIntroCardView } from "./components/ScriptIntroCardView";
import { ScriptLessonBottomDock } from "./components/ScriptLessonBottomDock";
import { ScriptLessonBriefingView } from "./components/ScriptLessonBriefingView";
import { ScriptLessonSummaryView } from "./components/ScriptLessonSummaryView";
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
  const { id, mode, examKey, itemId, skipBriefing } = useLocalSearchParams<{
    id: string;
    mode?: string;
    examKey?: string;
    itemId?: string;
    skipBriefing?: string;
  }>();

  const ctrl = useScriptLessonController({
    id,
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

  const progressPct = ctrl.showBriefing
    ? 0
    : computeUniqueStepProgressPct(ctrl.resolvedStepCount, ctrl.initialStepCount);

  const handleExit = () => {
    navigateBackOrReplace(router, "/(tabs)");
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

  const exitGuard = useSessionExitGuard({
    enabled: ctrl.hasSessionProgress,
    title: exitTitle,
    message: exitMessage,
    onConfirmExit: handleExit,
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

  if (ctrl.summaryMeta) {
    return (
      <ScriptLessonSummaryView
        lessonTitleNl={ctrl.deck.lesson.dashboardTitleNl}
        summaryMeta={ctrl.summaryMeta}
        isRemediationMode={ctrl.isRemediationMode}
        isWeakMode={ctrl.isWeakMode}
        isSpeakingCatchUpMode={ctrl.isSpeakingCatchUpMode}
        nextScriptLesson={ctrl.nextScriptLesson}
        onStartPhaseExam={() =>
          leaveSummaryOnce(() =>
            router.replace({ pathname: "/alphabet/exam", params: { mode: "phase" } })
          )
        }
        onOpenNextLesson={(nextId) =>
          leaveSummaryOnce(() => {
            const offer = claimPostSessionOffer();
            router.replace(
              offer
                ? {
                    pathname: offer === "reminder" ? "/reminder-offer" : "/save-progress",
                    params: { nextScriptLessonId: nextId },
                  }
                : { pathname: "/alphabet/lesson/[id]", params: { id: nextId } }
            );
          })
        }
        onRestart={ctrl.handleRestart}
        onBack={() => leaveSummaryOnce(handleExit)}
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
              <Pill
                label={ctrl.silentMode ? "Stil" : "Geluid"}
                tone={ctrl.silentMode ? "elevated" : "neutral"}
                bordered
                onPress={ctrl.toggleSilent}
                accessibilityRole="switch"
                checked={ctrl.silentMode}
                accessibilityLabel={SILENT_MODE_LABEL_NL}
                leadingIcon={
                  ctrl.silentMode ? (
                    <VolumeX size={14} color={theme.textSecondary} />
                  ) : (
                    <Volume2 size={14} color={theme.textSecondary} />
                  )
                }
              />
            }
            statusStrip={
              (!ctrl.showBriefing && ctrl.sessionSpeakingMuted && !ctrl.silentMode) ||
              (!ctrl.showBriefing && ctrl.writingMutedForSession) ? (
                <>
                  {!ctrl.showBriefing && ctrl.sessionSpeakingMuted && !ctrl.silentMode && (
                    <Pill
                      label="Spreken uit"
                      tone="elevated"
                      bordered
                      haptic
                      onPress={ctrl.handleUnmuteSpeakingSession}
                      accessibilityLabel="Spreken weer aanzetten"
                      leadingIcon={<MicOff size={14} color={theme.textSecondary} />}
                    />
                  )}
                  {!ctrl.showBriefing && ctrl.writingMutedForSession && (
                    <Pill
                      label="Schrijven uit"
                      tone="elevated"
                      bordered
                      haptic
                      onPress={ctrl.handleUnmuteWritingSession}
                      accessibilityLabel="Schrijven weer aanzetten"
                      leadingIcon={<PenOff size={14} color={theme.textSecondary} />}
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
