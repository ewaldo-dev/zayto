import React from "react";
import { StyleSheet } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { BottomDock, SuryoyeButton } from "@suryoye-ui";
import { LessonStep } from "../../../engine/lessonSession";
import { QuizFeedbackDock } from "../../quiz/components/QuizFeedbackDock";
import { resolveQuizFeedbackSolution } from "../../quiz/model/quizFeedbackSolution";
import { useAppStore } from "../../../store/useAppStore";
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
  const scriptMode = useAppStore((s) => s.scriptMode);
  const showDock =
    step?.type === "intro" ||
    (step?.type === "sentence_build" && !ctrl.isAnswered) ||
    ctrl.isAnswered;
  if (!showDock) return null;

  return (
    <BottomDock>
      {step?.type === "intro" && (
        <SuryoyeButton
          label="Begrepen"
          variant="primary"
          trailingIcon={ArrowRight}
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
          solution={resolveQuizFeedbackSolution(step, scriptMode)}
          onNext={ctrl.handleContinue}
        />
      )}
    </BottomDock>
  );
};

const styles = StyleSheet.create({
  fullWidthBtn: {
    width: "100%",
  },
});
