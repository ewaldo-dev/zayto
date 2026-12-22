import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Eye, Volume2 } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { SertoTileBuilder } from "../../../components/exercises/SertoTileBuilder";
import { SentenceWordBuilder } from "../../../components/exercises/SentenceWordBuilder";
import { PhoneticTypeInput } from "../../../components/exercises/PhoneticTypeInput";
import { SpeakShadowStep } from "../../../components/exercises/SpeakShadowStep";
import { cleanLatinDisplay } from "../../../engine/suraytLinguistics";
import { LessonStep } from "../../../engine/lessonSession";
import { AudioPromptCard } from "../../quiz/components/AudioPromptCard";
import { QuizOptionList } from "../../quiz/components/QuizOptionList";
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
    <>
      <Text style={[styles.promptLabel, { color: theme.textSecondary }]}>{getPromptLabel()}</Text>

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
});
