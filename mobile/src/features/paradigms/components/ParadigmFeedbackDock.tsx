import React from "react";
import { StyleSheet, Text } from "react-native";
import { BottomDock } from "@suryoye-ui";
import type { ParadigmEntry } from "../../../core/db/repositories/ParadigmRepository";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { QuizFeedbackDock } from "../../quiz/components/QuizFeedbackDock";
import { buildParadigmFeedbackCopy } from "../model/paradigmFeedbackModel";
import type { ParadigmQuestionStep, ParadigmStepFeedback } from "../model/paradigmPracticeMachine";

interface ParadigmFeedbackDockProps {
  entry: ParadigmEntry;
  question: ParadigmQuestionStep;
  feedback: ParadigmStepFeedback;
  scriptMode: ScriptDisplayMode;
  onNext: () => void;
}

/** Verdict, explanation, and next button under an answered paradigm question. */
export const ParadigmFeedbackDock: React.FC<ParadigmFeedbackDockProps> = ({
  entry,
  question,
  feedback,
  scriptMode,
  onNext,
}) => {
  const theme = useSuryoyeTheme();
  const { note, solution, hintNl } = buildParadigmFeedbackCopy(
    feedback,
    question.targetForm,
    entry,
    scriptMode
  );

  return (
    <BottomDock>
      {hintNl && <Text style={[styles.hint, { color: theme.textSecondary }]}>{hintNl}</Text>}
      <QuizFeedbackDock
        isCorrect={feedback.isCorrect}
        isRetry={Boolean(question.isRetry)}
        earnedXp={feedback.isCorrect ? 5 : 0}
        feedbackNote={note}
        solution={solution}
        onNext={onNext}
      />
    </BottomDock>
  );
};

const styles = StyleSheet.create({
  hint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 6,
  },
});
