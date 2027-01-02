import React from "react";
import { Text, View, StyleSheet } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { SertoTileBuilder } from "../../../components/exercises/SertoTileBuilder";
import { SentenceWordBuilder } from "../../../components/exercises/SentenceWordBuilder";
import { PhoneticTypeInput } from "../../../components/exercises/PhoneticTypeInput";
import { SpeakShadowStep } from "../../../components/exercises/SpeakShadowStep";
import { Pill } from "@suryoye-ui";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";
import { isSentenceLessonStep, LessonStep } from "../../../engine/lessonSession";
import type { AudioPlaybackRate } from "../../../engine/useAudioPlaybackState";
import { AudioPromptCard } from "../../quiz/components/AudioPromptCard";
import { QuizOptionList } from "../../quiz/components/QuizOptionList";
import { WordQuizStimulus } from "../../quiz/components/WordQuizStimulus";
import { getWordQuizPromptLabel } from "../../quiz/model/quizPromptLabels";
import { WritingExerciseStep } from "../../writing/components/WritingExerciseStep";
import { WritingTarget } from "../../writing/model/writingTypes";
import type { useLessonController } from "../hooks/useLessonController";
import { LessonIntroCard } from "./LessonIntroCard";

type LessonController = ReturnType<typeof useLessonController>;

interface LessonStageViewProps {
  step: LessonStep | null;
  ctrl: LessonController;
  activeWriteTarget: WritingTarget | null;
  isKeyboardVisible: boolean;
  onDrawingStateChange: (drawing: boolean) => void;
}

/**
 * Stage content for the active lesson phase: the prompt label plus the exercise component
 * matching the current step type (intro, speaking, Serto tiles, sentence build, writing,
 * phonetic typing, and option-based quizzes).
 */
export const LessonStageView: React.FC<LessonStageViewProps> = ({
  step,
  ctrl,
  activeWriteTarget,
  isKeyboardVisible,
  onDrawingStateChange,
}) => {
  const theme = useSuryoyeTheme();
  const reps = step?.repetitions ?? 0;

  const promptLabel = step
    ? getWordQuizPromptLabel({
        type: step.type,
        overrideWithRetryLabel: Boolean(step.isRetry),
        isRefresher: Boolean(step.isRefresher),
        useUnvocalizedSerto: Boolean(step.useUnvocalizedSerto),
        isCheck: "check" in step && Boolean(step.check),
        isExplanation: "isExplanation" in step && Boolean(step.isExplanation),
      })
    : "";

  const playByHand = (playbackRate: AudioPlaybackRate) => {
    ctrl.markManualPlay();
    ctrl.handlePlayAudio(playbackRate);
  };

  return (
    <>
      <Text style={[styles.promptLabel, { color: theme.textSecondary }]}>{promptLabel}</Text>

      {step?.type === "intro" && (
        <LessonIntroCard
          word={step.word}
          sentence={step.sentence}
          showLatin={ctrl.showIntroLatin}
          latinOnly={step.latinOnly}
          onPlayAudio={ctrl.handlePlayAudio}
        />
      )}

      {step?.type === "speak_shadow" && (
        <SpeakShadowStep
          key={step.stepKey}
          word={step.word}
          latinOnly={step.latinOnly}
          silentOptions={step.options}
          spokenCountThisRun={ctrl.spokenCountThisRun}
          silentMode={ctrl.silentMode || ctrl.sessionSpeakingMuted}
          onCheckAnswered={ctrl.handleCheckAnswered}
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
          latinOnly={step.latinOnly}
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
          onCheckAnswered={ctrl.handleCheckAnswered}
          onComplete={ctrl.handleWritingComplete}
          onSkipWritingSession={
            ctrl.isWriteTrainingMode ? undefined : ctrl.handleSkipWritingSession
          }
          onDrawingStateChange={onDrawingStateChange}
        />
      )}

      {step?.type === "nl_to_surayt_type" && (
        <PhoneticTypeInput
          key={step.stepKey}
          word={step.word}
          disabled={ctrl.isAnswered}
          isKeyboardVisible={isKeyboardVisible}
          onSubmit={ctrl.handleTypingSubmit}
        />
      )}

      {step && step.type !== "speak_shadow" && step.options.length > 0 && (
        <View style={styles.quizWrapper}>
          {step.type === "surayt_to_nl" && (
            <WordQuizStimulus
              mode="surayt_to_nl"
              scriptContext="follow_preference"
              word={step.word}
              repetitions={reps}
              latinOnly={step.latinOnly}
              latinHintRevealed={ctrl.latinHintRevealed}
              onRevealLatinHint={ctrl.revealLatinHint}
              onPlayAudio={hasPlayableAudio(step.word) ? () => playByHand(1.0) : undefined}
            />
          )}

          {step.type === "serto_only_to_nl" && (
            <WordQuizStimulus
              mode="serto_only_to_nl"
              scriptContext="force_serto"
              word={step.word}
              useUnvocalizedSerto={step.useUnvocalizedSerto}
            />
          )}

          {step.type === "dialogue_listen" && (
            <Pill
              label={step.dialogueContextLabel ?? "Herken de zin"}
              tone="neutral"
              size="sm"
              bordered
              style={styles.dialogueContextBadge}
            />
          )}

          {(step.type === "audio_only" || step.type === "dialogue_listen") && (
            <AudioPromptCard
              itemId={isSentenceLessonStep(step) ? step.sentence.id : step.word.id}
              onPlayNormal={() => playByHand(1.0)}
              onPlaySlow={() => playByHand(0.75)}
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
    </>
  );
};

const styles = StyleSheet.create({
  promptLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    textAlign: "center",
    marginBottom: 16,
  },
  dialogueContextBadge: {
    alignSelf: "center",
    marginBottom: 10,
  },
  quizWrapper: { flex: 1 },
});
