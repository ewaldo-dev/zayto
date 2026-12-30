import { useCallback, useState } from "react";
import type { LessonStep } from "../../../engine/lessonSession";
import {
  evaluateSentenceBuildAnswer,
  SentenceBuildChip,
} from "../../../engine/sentenceBuildBuilder";

interface UseSentenceBuildPickerParams {
  currentStep: LessonStep | null;
  isAnswered: boolean;
  finalizeAnswer: (isCorrect: boolean) => Promise<unknown>;
}

/** Holds the chips a learner picked for a sentence building step and checks the result. */
export function useSentenceBuildPicker({
  currentStep,
  isAnswered,
  finalizeAnswer,
}: UseSentenceBuildPickerParams) {
  const [sentenceBuildPicked, setSentenceBuildPicked] = useState<SentenceBuildChip[]>([]);

  const resetSentenceBuild = useCallback(() => setSentenceBuildPicked([]), []);

  const handlePickSentenceChip = (chip: SentenceBuildChip) => {
    if (isAnswered || currentStep?.type !== "sentence_build") return;
    const maxLen = currentStep.sentenceBuild.targetChunks.length;
    setSentenceBuildPicked((prev) => {
      if (prev.length >= maxLen || prev.some((c) => c.id === chip.id)) return prev;
      return [...prev, chip];
    });
  };

  const handleRemoveSentenceChip = (chipId: string) => {
    if (isAnswered) return;
    setSentenceBuildPicked((prev) => prev.filter((c) => c.id !== chipId));
  };

  const handleBackspaceSentenceChip = () => {
    if (isAnswered) return;
    setSentenceBuildPicked((prev) => prev.slice(0, -1));
  };

  const handleCheckSentenceBuild = async () => {
    if (isAnswered || currentStep?.type !== "sentence_build") return;
    if (sentenceBuildPicked.length !== currentStep.sentenceBuild.targetChunks.length) return;
    await finalizeAnswer(
      evaluateSentenceBuildAnswer(sentenceBuildPicked, currentStep.sentenceBuild)
    );
  };

  return {
    sentenceBuildPicked,
    resetSentenceBuild,
    handlePickSentenceChip,
    handleRemoveSentenceChip,
    handleBackspaceSentenceChip,
    handleCheckSentenceBuild,
  };
}
