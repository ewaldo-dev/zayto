import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { isSentenceLessonStep, LessonStep } from "../../../engine/lessonSession";
import { QuizFeedbackDock } from "../../quiz/components/QuizFeedbackDock";
import type { useLessonController } from "../hooks/useLessonController";

type LessonController = ReturnType<typeof useLessonController>;

interface LessonFooterBarProps {
  step: LessonStep | null;
  ctrl: LessonController;
}

/**
 * Bottom action dock for the lesson stage: the intro continue button, the sentence build
 * check button, and the answer feedback dock. Renders nothing when the current phase needs
 * no footer action.
 */
export const LessonFooterBar: React.FC<LessonFooterBarProps> = ({ step, ctrl }) => {
  const theme = useSuryoyeTheme();

  const showDock =
    step?.type === "intro" ||
    (step?.type === "sentence_build" && !ctrl.isAnswered) ||
    ctrl.isAnswered;
  if (!showDock) return null;

  return (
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
          disabled={ctrl.sentenceBuildPicked.length !== step.sentenceBuild.targetChunks.length}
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
                ctrl.sentenceBuildPicked.length === step.sentenceBuild.targetChunks.length ? 0 : 1,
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
          onReplayAudio={isSentenceLessonStep(step) ? () => ctrl.handlePlayAudio(1.0) : undefined}
          onNext={ctrl.handleContinue}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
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
  primaryBtnText: { fontFamily: "NotoSans-Bold", fontSize: 16 },
});
