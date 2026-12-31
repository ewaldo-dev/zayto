import React from "react";
import { render } from "@testing-library/react-native";
import { ScriptReviewPromptCard } from "../../../src/features/review/components/ScriptReviewPromptCard";
import { QuizFeedbackDock } from "../../../src/features/quiz/components/QuizFeedbackDock";
import { ScriptReviewStep } from "../../../src/features/review/model/scriptReviewStepBuilder";

jest.mock("lucide-react-native", () => ({
  ArrowRight: "ArrowRight",
  Turtle: "Turtle",
  Volume2: "Volume2",
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
  },
}));

describe("script review retry and feedback UI", () => {
  test("renders promptSubtitleNl for latin_to_serto even without promptSerto", async () => {
    const step: ScriptReviewStep = {
      type: "script_review",
      stepKey: "script_rev_1_latin_to_serto_alpha_02_b_retry",
      itemId: "alpha_02_b",
      itemType: "letter",
      itemKind: "base_letter",
      questionType: "latin_to_serto",
      promptTitleNl: 'Welke Serto-letter is "Beth" (b)?',
      promptSubtitleNl: "Klank: b",
      options: [],
      correctOptionId: "alpha_02_b",
      correctNameLat: "Beth",
      skillPillar: "serto_reading",
      repetitions: 1,
      isRetry: true,
    };

    const { getByText } = await render(
      <ScriptReviewPromptCard step={step} onManualPlay={jest.fn()} />
    );
    expect(getByText("Klank: b")).toBeTruthy();
  });

  test("shows Goed hersteld! for a correct retry", async () => {
    const { getByText, queryByText } = await render(
      <QuizFeedbackDock isCorrect isRetry earnedXp={0} solution={null} onNext={jest.fn()} />
    );
    expect(getByText("Goed hersteld!")).toBeTruthy();
    expect(queryByText("Goed!")).toBeNull();
  });
});
