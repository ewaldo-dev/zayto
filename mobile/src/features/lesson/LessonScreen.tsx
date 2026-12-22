import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowRight, Eye, MicOff, PenOff, Volume2, X } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { DualScriptText } from "../../components/typography/DualScriptText";
import { SertoTileBuilder } from "../../components/exercises/SertoTileBuilder";
import { SentenceWordBuilder } from "../../components/exercises/SentenceWordBuilder";
import { PhoneticTypeInput } from "../../components/exercises/PhoneticTypeInput";
import { SpeakShadowStep } from "../../components/exercises/SpeakShadowStep";
import { SmoothProgressBar } from "../../components/suryoye-ui/SmoothProgressBar";
import { useKeyboardHeight } from "../../hooks/useKeyboardHeight";
import { cleanLatinDisplay } from "../../engine/suraytLinguistics";
import { isSentenceLessonStep } from "../../engine/lessonSession";
import { WritingExerciseStep } from "../writing/components/WritingExerciseStep";
import { buildWordTarget, extractWritableWordParts } from "../writing/engine/writingTargetBuilder";
import { AudioPromptCard } from "../quiz/components/AudioPromptCard";
import { QuizOptionList } from "../quiz/components/QuizOptionList";
import { QuizFeedbackDock } from "../quiz/components/QuizFeedbackDock";
import { LessonIntroCard } from "./components/LessonIntroCard";
import { LessonSummaryView } from "./components/LessonSummaryView";
import { useLessonController } from "./hooks/useLessonController";

export default function LessonScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { id, mode, examKey } = useLocalSearchParams<{
    id: string;
    mode?: string;
    examKey?: string;
  }>();

  const ctrl = useLessonController(id, mode, examKey);
  const [isDrawing, setIsDrawing] = useState(false);
  const [navigatingKey, setNavigatingKey] = useState<string | null>(null);
  const navigatingRef = useRef(false);
  const summarySessionKey = `${id ?? ""}|${mode ?? ""}|${examKey ?? ""}|${ctrl.isCompleted}`;
  const isNavigating = navigatingKey === summarySessionKey;

  useEffect(() => {
    navigatingRef.current = false;
  }, [summarySessionKey]);

  const safeBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(tabs)/learn" as any);
  }, [router]);

  const goToLearnPath = useCallback(() => {
    router.replace("/(tabs)/learn" as any);
  }, [router]);
  const activeWriteWord = ctrl.currentStep?.type === "word_write" ? ctrl.currentStep.word : null;
  const activeWriteTarget = useMemo(() => {
    if (!activeWriteWord) return null;
    const part =
      extractWritableWordParts(activeWriteWord.suraytSerto)[0] ?? activeWriteWord.suraytSerto;
    return buildWordTarget(part);
  }, [activeWriteWord]);
  const { keyboardHeightSv, isKeyboardVisible, onContainerLayout } = useKeyboardHeight();
  const keyboardLiftStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeightSv.value,
  }));

  if (ctrl.loading) {
    return (
      <SafeAreaView style={[styles.centerScreen, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primaryText} />
      </SafeAreaView>
    );
  }

  if (ctrl.isCompleted && ctrl.completionResolution) {
    const resolution = ctrl.completionResolution;
    const accuracy =
      ctrl.totalQuizAttempts > 0
        ? Math.round((ctrl.correctQuizAttempts / ctrl.totalQuizAttempts) * 100)
        : 100;

    const handlePrimaryAction = async () => {
      if (navigatingRef.current) return;
      navigatingRef.current = true;
      setNavigatingKey(summarySessionKey);

      const { kind, targetRoute } = resolution.primaryAction;
      if (kind === "next_round" || kind === "repeat_refresh" || kind === "repeat_write") {
        try {
          await ctrl.loadRound();
        } finally {
          navigatingRef.current = false;
          setNavigatingKey(null);
        }
        return;
      }
      if (kind === "go_to_learn_path") {
        goToLearnPath();
        return;
      }
      if (kind === "go_back") {
        safeBack();
        return;
      }
      if (targetRoute) {
        router.replace(targetRoute as any);
        return;
      }
      goToLearnPath();
    };

    const handleSecondaryAction = () => {
      if (navigatingRef.current || !resolution.secondaryAction) return;
      navigatingRef.current = true;
      setNavigatingKey(summarySessionKey);

      const { kind, targetRoute } = resolution.secondaryAction;
      if (kind === "start_refresh" && targetRoute) {
        router.replace(targetRoute as any);
        return;
      }
      if (kind === "go_to_learn_path") {
        goToLearnPath();
        return;
      }
      safeBack();
    };

    return (
      <LessonSummaryView
        resolution={resolution}
        wordCount={ctrl.roundData?.batchWords.length ?? 0}
        accuracy={accuracy}
        sessionXp={ctrl.sessionXp}
        isTransitioning={isNavigating}
        onPrimaryAction={handlePrimaryAction}
        onSecondaryAction={handleSecondaryAction}
      />
    );
  }

  if (!ctrl.roundData || ctrl.steps.length === 0) {
    return (
      <SafeAreaView style={[styles.centerScreen, { backgroundColor: theme.background }]}>
        <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
          Geen woorden gevonden voor deze les.
        </Text>
        <Pressable
          onPress={safeBack}
          style={[styles.primaryBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
        >
          <Text style={styles.primaryBtnText}>Terug</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const step = ctrl.currentStep;
  const isTypingStep = step?.type === "nl_to_surayt_type";
  const progressPct = Math.round(
    ((ctrl.currentIdx + (ctrl.isAnswered ? 1 : 0)) / ctrl.steps.length) * 100
  );
  const reps = step?.repetitions ?? 0;

  const getPromptLabel = () => {
    if (!step) return "";
    if (step.isRetry) return "Nog een keer proberen";
    const labels: Record<typeof step.type, string> = {
      intro: "Nieuw woord: luister eerst",
      speak_shadow: "Spreek na & vergelijk",
      surayt_to_nl: "Kies de juiste vertaling",
      serto_only_to_nl: "Lees het Serto en kies de vertaling",
      nl_to_surayt: "Welk Surayt-woord is dit?",
      nl_to_surayt_type: "Typ het Surayt-woord (fonetisch)",
      serto_tile_build: "Bouw het woord in Serto",
      word_write: "Schrijf het woord in Serto",
      audio_only: "Luister goed en kies de vertaling",
      dialogue_listen: "Dialoog: wat hoor je?",
      sentence_build: "Bouw de Surayt-zin",
    };
    const baseLabel = labels[step.type];
    if (step.isRefresher) {
      return `Opfrisser: ${baseLabel.charAt(0).toLowerCase()}${baseLabel.slice(1)}`;
    }
    return baseLabel;
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}
    >
      <Animated.View style={[styles.container, keyboardLiftStyle]} onLayout={onContainerLayout}>
        <View style={styles.topBar}>
          <Pressable onPress={safeBack} hitSlop={10} style={styles.closeBtn}>
            <X size={22} color={theme.textSecondary} />
          </Pressable>

          <SmoothProgressBar progressPct={Math.max(4, progressPct)} trackColor={theme.surface} />

          {ctrl.sessionSpeakingMuted && (
            <Pressable
              onPress={ctrl.handleUnmuteSpeakingSession}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Spreken weer aanzetten"
              style={[
                styles.speakMutedPill,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <MicOff size={14} color={theme.textMuted} />
              <Text style={[styles.speakMutedPillText, { color: theme.textMuted }]}>
                Spreken uit
              </Text>
            </Pressable>
          )}
          {ctrl.writingMutedForSession && !ctrl.isWriteTrainingMode && (
            <Pressable
              onPress={ctrl.handleUnmuteWritingSession}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Schrijven weer aanzetten"
              style={[
                styles.speakMutedPill,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <PenOff size={14} color={theme.textMuted} />
              <Text style={[styles.speakMutedPillText, { color: theme.textMuted }]}>
                Schrijven uit
              </Text>
            </Pressable>
          )}
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.stageContent,
            (isTypingStep || isKeyboardVisible) && styles.stageContentTopAnchored,
          ]}
          showsVerticalScrollIndicator={isKeyboardVisible}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!isDrawing}
        >
          <Text style={[styles.promptLabel, { color: theme.textSecondary }]}>
            {getPromptLabel()}
          </Text>

          {step?.type === "intro" && (
            <LessonIntroCard
              word={step.word}
              showLatin={ctrl.showIntroLatin}
              onPlayAudio={ctrl.handlePlayAudio}
            />
          )}

          {step?.type === "speak_shadow" && (
            <SpeakShadowStep
              key={step.stepKey}
              word={step.word}
              silentOptions={step.options}
              spokenCountThisRun={ctrl.spokenCountThisRun}
              silentMode={ctrl.silentMode || ctrl.sessionSpeakingMuted}
              onComplete={ctrl.handleSpeakingComplete}
              onMuteSpeakingSession={ctrl.handleMuteSpeakingSession}
              onUnmuteSpeakingSession={ctrl.handleUnmuteSpeakingSession}
            />
          )}

          {step?.type === "serto_tile_build" && (
            <SertoTileBuilder
              key={step.stepKey}
              word={step.word}
              disabled={ctrl.isAnswered}
              onSubmit={ctrl.handleTileSubmit}
            />
          )}

          {step?.type === "sentence_build" && (
            <SentenceWordBuilder
              key={step.stepKey}
              sentence={step.sentence}
              payload={step.sentenceBuild}
              picked={ctrl.sentenceBuildPicked}
              contextLabel={step.dialogueContextLabel}
              disabled={ctrl.isAnswered}
              onPlayHintAudio={() => ctrl.handlePlayAudio(1.0)}
              onPickChip={ctrl.handlePickSentenceChip}
              onRemoveChip={ctrl.handleRemoveSentenceChip}
              onBackspace={ctrl.handleBackspaceSentenceChip}
            />
          )}

          {step?.type === "word_write" && activeWriteTarget && (
            <WritingExerciseStep
              key={step.stepKey}
              target={activeWriteTarget}
              stage={step.writingStage ?? "guided"}
              promptTitleNl={step.word.translationNl}
              promptSubtitleNl={cleanLatinDisplay(step.word.suraytLat)}
              hideSubtitleInFreehand
              audioItemId={step.word.id}
              audioUrl={step.word.audioUrl}
              audioAltUrl={step.word.audioAltUrl}
              silentMode={ctrl.silentMode}
              disabled={ctrl.isAnswered}
              onComplete={ctrl.handleWritingComplete}
              onSkipWritingSession={
                ctrl.isWriteTrainingMode ? undefined : ctrl.handleSkipWritingSession
              }
              onDrawingStateChange={setIsDrawing}
            />
          )}

          {step?.type === "nl_to_surayt_type" && (
            <PhoneticTypeInput
              key={step.stepKey}
              word={step.word}
              disabled={ctrl.isAnswered}
              onSubmit={ctrl.handleTypingSubmit}
            />
          )}

          {step && step.type !== "speak_shadow" && step.options.length > 0 && (
            <View style={styles.quizWrapper}>
              {step.type === "surayt_to_nl" && (
                <View
                  style={[
                    styles.stimulusCard,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <DualScriptText
                    serto={step.word.suraytSerto}
                    latin={reps <= 1 || ctrl.latinHintRevealed ? step.word.suraytLat : undefined}
                    forceMode={reps <= 1 || ctrl.latinHintRevealed ? "dual" : "serto_only"}
                    variant="2xl"
                    bold
                    align="center"
                  />

                  {reps === 2 && !ctrl.latinHintRevealed && (
                    <Pressable
                      onPress={() => ctrl.setLatinHintRevealed(true)}
                      style={[styles.inlineAudioPill, { backgroundColor: theme.surface }]}
                    >
                      <Eye size={14} color={theme.textSecondary} />
                      <Text style={[styles.audioSlowText, { color: theme.textSecondary }]}>
                        Uitspraak-hint
                      </Text>
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => ctrl.handlePlayAudio(1.0)}
                    style={[styles.inlineAudioPill, { backgroundColor: theme.primarySoft }]}
                  >
                    <Volume2 size={16} color={theme.primaryText} />
                    <Text style={[styles.inlineAudioText, { color: theme.primaryText }]}>
                      Opnieuw horen
                    </Text>
                  </Pressable>
                </View>
              )}

              {step.type === "serto_only_to_nl" && (
                <View
                  style={[
                    styles.stimulusCard,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <DualScriptText
                    serto={
                      step.useUnvocalizedSerto && step.word.suraytSertoUnvocalized
                        ? step.word.suraytSertoUnvocalized
                        : step.word.suraytSerto
                    }
                    forceMode="serto_only"
                    variant="hero"
                    bold
                    align="center"
                  />
                </View>
              )}

              {step.type === "dialogue_listen" && (
                <View
                  style={[
                    styles.dialogueContextBadge,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.dialogueContextBadgeText, { color: theme.textSecondary }]}>
                    {step.dialogueContextLabel ?? "Herken de zin"}
                  </Text>
                </View>
              )}

              {(step.type === "audio_only" || step.type === "dialogue_listen") && (
                <AudioPromptCard
                  onPlayNormal={() => ctrl.handlePlayAudio(1.0)}
                  onPlaySlow={() => ctrl.handlePlayAudio(0.75)}
                />
              )}

              <QuizOptionList
                options={step.options}
                isAnswered={ctrl.isAnswered}
                selectedOptionId={ctrl.selectedOptionId}
                onSelect={ctrl.handleSelectOption}
              />
            </View>
          )}
        </ScrollView>

        {(step?.type === "intro" ||
          (step?.type === "sentence_build" && !ctrl.isAnswered) ||
          ctrl.isAnswered) && (
          <View
            style={[
              styles.bottomDock,
              { borderTopColor: theme.border, backgroundColor: theme.background },
            ]}
          >
            {step?.type === "intro" && (
              <Pressable
                onPress={ctrl.handleContinue}
                style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>Begrepen</Text>
                <ArrowRight size={18} color={theme.onPrimary} />
              </Pressable>
            )}

            {step?.type === "sentence_build" && !ctrl.isAnswered && (
              <Pressable
                disabled={
                  ctrl.sentenceBuildPicked.length !== step.sentenceBuild.targetChunks.length
                }
                onPress={ctrl.handleCheckSentenceBuild}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor:
                      ctrl.sentenceBuildPicked.length === step.sentenceBuild.targetChunks.length
                        ? theme.primary
                        : theme.surface,
                    borderColor:
                      ctrl.sentenceBuildPicked.length === step.sentenceBuild.targetChunks.length
                        ? theme.primary
                        : theme.border,
                    borderWidth:
                      ctrl.sentenceBuildPicked.length === step.sentenceBuild.targetChunks.length
                        ? 0
                        : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    {
                      color:
                        ctrl.sentenceBuildPicked.length === step.sentenceBuild.targetChunks.length
                          ? theme.onPrimary
                          : theme.textMuted,
                    },
                  ]}
                >
                  Controleer
                </Text>
              </Pressable>
            )}

            {step && step.type !== "intro" && ctrl.isAnswered && (
              <QuizFeedbackDock
                isCorrect={Boolean(ctrl.isLastCorrect)}
                earnedXp={ctrl.lastEarnedXp}
                feedbackNote={ctrl.feedbackNote}
                word={isSentenceLessonStep(step) ? undefined : step.word}
                dialogueSentence={isSentenceLessonStep(step) ? step.sentence : undefined}
                onReplayAudio={
                  isSentenceLessonStep(step) ? () => ctrl.handlePlayAudio(1.0) : undefined
                }
                onNext={ctrl.handleContinue}
              />
            )}
          </View>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  centerScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyTitle: { fontFamily: "NotoSans-Bold", fontSize: 17, textAlign: "center" },
  container: { flex: 1, ...centeredContentStyle },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 12,
  },
  closeBtn: { padding: 4 },
  speakMutedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  speakMutedPillText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 11,
  },
  stageContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  stageContentTopAnchored: {
    justifyContent: "flex-start",
    paddingTop: 12,
    paddingBottom: 28,
  },
  promptLabel: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 16,
  },
  dialogueContextBadge: {
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 10,
  },
  dialogueContextBadgeText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 12,
  },
  quizWrapper: { flex: 1 },
  stimulusCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: "center",
    marginBottom: 16,
  },
  inlineAudioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginTop: 12,
  },
  inlineAudioText: { fontFamily: "NotoSans-Bold", fontSize: 13 },
  audioSlowText: { fontFamily: "NotoSans-Bold", fontSize: 13 },
  bottomDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
    minHeight: 74,
    justifyContent: "center",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  primaryBtnText: { fontFamily: "NotoSans-Bold", color: "#FFFFFF", fontSize: 16 },
});
