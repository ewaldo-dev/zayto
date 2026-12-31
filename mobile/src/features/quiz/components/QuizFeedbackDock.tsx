import React from "react";
import { StyleSheet, View } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { SuryoyeButton } from "@suryoye-ui";
import type { AnswerDetail, AnswerNote } from "../model/quizFeedbackSolution";
import { AnswerVerdict } from "./AnswerVerdict";

interface QuizFeedbackDockProps {
  isCorrect: boolean;
  isRetry?: boolean;
  earnedXp: number;
  /** Replaces the standard verdict of a correct answer. */
  feedbackNote?: AnswerNote | null;
  /** Shown after a wrong answer only. */
  solution: AnswerDetail | null;
  onNext: () => void;
}

/** XP arrives after saving, so it is a hint on the button: the live region must not change. */
export const QuizFeedbackDock: React.FC<QuizFeedbackDockProps> = ({
  isCorrect,
  isRetry = false,
  earnedXp,
  feedbackNote,
  solution,
  onNext,
}) => {
  const note: AnswerNote | null = isCorrect
    ? (feedbackNote ?? (isRetry ? { verdictNl: "Goed hersteld!" } : null))
    : null;
  const noteDetail: AnswerDetail | null = note?.detailNl
    ? { latin: note.detailNl, mode: "latin_only" }
    : null;

  return (
    <View style={styles.wrap}>
      <AnswerVerdict
        isCorrect={isCorrect}
        verdictNl={note?.verdictNl}
        detail={isCorrect ? noteDetail : solution}
      />
      <SuryoyeButton
        label="Volgende"
        onPress={onNext}
        variant={isCorrect ? "growth" : "primary"}
        trailingIcon={ArrowRight}
        accessibilityHint={earnedXp > 0 ? `${earnedXp} XP verdiend` : undefined}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
});
