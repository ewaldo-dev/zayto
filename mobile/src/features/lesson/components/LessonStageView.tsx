import React from "react";
import { Text, View, StyleSheet } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SertoTileBuilder } from "../../../components/exercises/SertoTileBuilder";
import { SentenceWordBuilder } from "../../../components/exercises/SentenceWordBuilder";
import { PhoneticTypeInput } from "../../../components/exercises/PhoneticTypeInput";
import { SpeakShadowStep } from "../../../components/exercises/SpeakShadowStep";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";
import { LessonStep } from "../../../engine/lessonSession";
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
      })
    : "";

  return (
    <>
      <Text style={[styles.promptLabel, { color: theme.textSecondary }]}>{promptLabel}</Text>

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
          onDrawingStateChange={onDrawingStateChange}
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
            <WordQuizStimulus
              mode="surayt_to_nl"
              word={step.word}
              repetitions={reps}
              latinHintRevealed={ctrl.latinHintRevealed}
              onRevealLatinHint={() => ctrl.setLatinHintRevealed(true)}
              onPlayAudio={() => ctrl.handlePlayAudio(1.0)}
            />
          )}

          {step.type === "serto_only_to_nl" && (
            <WordQuizStimulus
              mode="serto_only_to_nl"
              word={step.word}
              useUnvocalizedSerto={step.useUnvocalizedSerto}
            />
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
    </>
  );
};

const styles = StyleSheet.create({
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
});
