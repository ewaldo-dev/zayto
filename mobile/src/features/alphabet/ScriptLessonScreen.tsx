import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MicOff,
  PenOff,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react-native";
import { EmptyStateView } from "../../components/suryoye-ui/EmptyStateView";
import { SmoothProgressBar } from "../../components/suryoye-ui/SmoothProgressBar";
import { SuryoyeButton } from "../../components/suryoye-ui/SuryoyeButton";
import { useSessionExitGuard } from "../../hooks/useSessionExitGuard";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS, padSertoText } from "../../theme/typography";
import { WritingExerciseStep } from "../writing/components/WritingExerciseStep";
import { buildLetterTarget } from "../writing/engine/writingTargetBuilder";
import { ScriptIntroCardView } from "./components/ScriptIntroCardView";
import { ScriptLessonBriefingView } from "./components/ScriptLessonBriefingView";
import { ScriptLessonQuizStage } from "./components/ScriptLessonQuizStage";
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

  const activeWritePrompt = ctrl.activeStep?.kind === "write" ? ctrl.activeStep.prompt : null;
  const activeWriteTarget = useMemo(() => {
    if (!activeWritePrompt) return null;
    return buildLetterTarget(activeWritePrompt.sertoGlyph, {
      form: activeWritePrompt.contextualForm,
    });
  }, [activeWritePrompt]);

  const progressPct = ctrl.showBriefing
    ? 0
    : Math.round(((ctrl.stepIndex + 1) / Math.max(1, ctrl.queue.length)) * 100);

  const handleExit = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(tabs)" as any);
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
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <ScriptLessonSummaryView
          lessonTitleNl={ctrl.deck.lesson.dashboardTitleNl}
          summaryMeta={ctrl.summaryMeta}
          isRemediationMode={ctrl.isRemediationMode}
          isWeakMode={ctrl.isWeakMode}
          isSpeakingCatchUpMode={ctrl.isSpeakingCatchUpMode}
          nextScriptLesson={ctrl.nextScriptLesson}
          onStartPhaseExam={() => router.replace("/alphabet/exam?mode=phase" as any)}
          onOpenNextLesson={(nextId) => router.replace(`/alphabet/lesson/${nextId}` as any)}
          onRestart={ctrl.handleRestart}
          onBack={handleExit}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      {/* 1. Calm 3-Element Tunnel-Vision Top Bar: Back + Smooth Animated Bar + Neutral Mute */}
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <Pressable onPress={exitGuard.requestExit} hitSlop={10} accessibilityLabel="Sluiten">
            <ArrowLeft size={22} color={theme.textPrimary} />
          </Pressable>

          <SmoothProgressBar progressPct={progressPct} />

          {!ctrl.showBriefing && ctrl.sessionSpeakingMuted && !ctrl.silentMode && (
            <Pressable
              onPress={ctrl.handleUnmuteSpeakingSession}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Spreken weer aanzetten"
              style={[
                styles.mutePill,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <MicOff size={14} color={theme.textMuted} />
              <Text style={[styles.mutePillText, { color: theme.textMuted }]}>Spreken uit</Text>
            </Pressable>
          )}

          {!ctrl.showBriefing && ctrl.writingMutedForSession && (
            <Pressable
              onPress={ctrl.handleUnmuteWritingSession}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Schrijven weer aanzetten"
              style={[
                styles.mutePill,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <PenOff size={14} color={theme.textMuted} />
              <Text style={[styles.mutePillText, { color: theme.textMuted }]}>Schrijven uit</Text>
            </Pressable>
          )}

          <Pressable
            onPress={ctrl.toggleSilent}
            hitSlop={8}
            accessibilityRole="switch"
            accessibilityState={{ checked: !ctrl.silentMode }}
            accessibilityLabel={ctrl.silentMode ? "Geluid aanzetten" : "Stil oefenen aanzetten"}
            style={[
              styles.mutePill,
              {
                backgroundColor: ctrl.silentMode ? theme.surfaceElevated : theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            {ctrl.silentMode ? (
              <VolumeX size={14} color={theme.textMuted} />
            ) : (
              <Volume2 size={14} color={theme.textSecondary} />
            )}
            <Text
              style={[
                styles.mutePillText,
                { color: ctrl.silentMode ? theme.textMuted : theme.textSecondary },
              ]}
            >
              {ctrl.silentMode ? "Stil" : "Geluid"}
            </Text>
          </Pressable>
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
              <ScriptLessonQuizStage
                question={ctrl.activeStep.question}
                isRetry={ctrl.activeStep.isRetry}
                selectedId={ctrl.selectedId}
                onSelectOption={ctrl.handleSelectOption}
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
          {ctrl.activeStep?.kind !== "speak" && ctrl.activeStep?.kind !== "write" && (
            <View style={[styles.bottomDock, { borderTopColor: theme.border }]}>
              <View style={styles.bottomDockInner}>
                {ctrl.activeStep?.kind === "intro" ? (
                  <View style={styles.introDockRow}>
                    {ctrl.canGoBackIntro && (
                      <Pressable
                        onPress={ctrl.handleStepBack}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.backStepBtn,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: theme.border,
                            opacity: pressed ? 0.8 : 1,
                          },
                        ]}
                      >
                        <ArrowLeft size={16} color={theme.textPrimary} />
                        <Text style={[styles.backStepText, { color: theme.textPrimary }]}>
                          Vorige
                        </Text>
                      </Pressable>
                    )}
                    <SuryoyeButton
                      label={ctrl.introCtaLabel}
                      onPress={ctrl.handleAdvance}
                      variant="primary"
                      haptic="none"
                      trailingIcon={
                        !ctrl.introCtaIsJoiningStep ? (
                          <ArrowRight size={17} color={theme.onPrimary} />
                        ) : undefined
                      }
                      style={styles.dockPrimaryFlex}
                    />
                  </View>
                ) : ctrl.activeStep?.kind === "quiz" && ctrl.selectedId !== null ? (
                  (() => {
                    const quizQuestion = ctrl.activeStep.question;
                    const isCorrectAnswer = ctrl.selectedId === quizQuestion.correctOptionId;
                    return (
                      <View style={styles.feedbackDock}>
                        <View
                          style={[
                            styles.feedbackBanner,
                            {
                              backgroundColor: isCorrectAnswer
                                ? theme.oliveSoft
                                : theme.primarySoft,
                              borderColor: isCorrectAnswer ? theme.olive : theme.error,
                            },
                          ]}
                        >
                          {isCorrectAnswer ? (
                            <CheckCircle2 size={18} color={theme.oliveText} />
                          ) : (
                            <XCircle size={18} color={theme.errorText} />
                          )}
                          <Text
                            style={[styles.feedbackLine, { color: theme.textPrimary }]}
                            numberOfLines={2}
                          >
                            {quizQuestion.explanationNl
                              .split(/([\u0700-\u074F\u200D]+)/g)
                              .map((part, idx) =>
                                /[\u0700-\u074F]/.test(part) ? (
                                  <Text key={idx} style={styles.inlineSerto}>
                                    {padSertoText(part)}
                                  </Text>
                                ) : (
                                  part
                                )
                              )}
                          </Text>
                        </View>
                        <SuryoyeButton
                          label={
                            ctrl.stepIndex + 1 >= ctrl.queue.length
                              ? "Bekijk resultaat"
                              : "Volgende"
                          }
                          onPress={ctrl.handleAdvance}
                          variant={isCorrectAnswer ? "growth" : "primary"}
                          haptic="none"
                          trailingIcon={
                            <ArrowRight
                              size={17}
                              color={isCorrectAnswer ? theme.onOlive : theme.onPrimary}
                            />
                          }
                          style={styles.dockPrimaryBtn}
                        />
                      </View>
                    );
                  })()
                ) : (
                  <View style={styles.dockHintWrap}>
                    <Text style={[styles.dockHintText, { color: theme.textMuted }]}>
                      Kies het juiste antwoord
                    </Text>
                  </View>
                )}
              </View>
            </View>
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
  topBarInner: {
    ...centeredContentStyle,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  mutePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  mutePillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  stageScroll: { flex: 1 },
  stageContent: {
    ...centeredContentStyle,
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  bottomDock: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomDockInner: {
    ...centeredContentStyle,
  },
  introDockRow: { flexDirection: "row", gap: 10 },
  backStepBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  backStepText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  dockPrimaryFlex: { flex: 1 },
  dockPrimaryBtn: {
    width: "100%",
  },
  feedbackDock: { gap: 10 },
  feedbackBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  feedbackLine: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  inlineSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 19,
    includeFontPadding: true,
  },
  dockHintWrap: { height: 48, alignItems: "center", justifyContent: "center" },
  dockHintText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
});
