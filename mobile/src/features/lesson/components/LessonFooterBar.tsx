import React from "react";
import { StyleSheet, View } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { isSentenceLessonStep, LessonStep } from "../../../engine/lessonSession";
import { QuizFeedbackDock } from "../../quiz/components/QuizFeedbackDock";
import { resolveQuizFeedbackContext } from "../../quiz/model/quizScriptDisplay";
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
        <SuryoyeButton
          label="Begrepen"
          variant="primary"
          trailingIcon={<ArrowRight size={18} color={theme.onPrimary} />}
          onPress={ctrl.handleContinue}
          style={styles.fullWidthBtn}
        />
      )}

      {step?.type === "sentence_build" && !ctrl.isAnswered && (
        <SuryoyeButton
          label="Controleer"
          variant="primary"
          disabled={ctrl.sentenceBuildPicked.length !== step.sentenceBuild.targetChunks.length}
          onPress={ctrl.handleCheckSentenceBuild}
          style={styles.fullWidthBtn}
        />
      )}

      {step && step.type !== "intro" && ctrl.isAnswered && (
        <QuizFeedbackDock
          isCorrect={Boolean(ctrl.isLastCorrect)}
          earnedXp={ctrl.lastEarnedXp}
          feedbackNote={ctrl.feedbackNote}
          word={isSentenceLessonStep(step) ? undefined : step.word}
          dialogueSentence={isSentenceLessonStep(step) ? step.sentence : undefined}
          scriptContext={resolveQuizFeedbackContext(step.type)}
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
  fullWidthBtn: {
    width: "100%",
  },
});
