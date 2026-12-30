import React from "react";
import { render } from "@testing-library/react-native";
import { ScriptReviewPromptCard } from "../../../src/features/review/components/ScriptReviewPromptCard";
import { QuizFeedbackDock } from "../../../src/features/quiz/components/QuizFeedbackDock";
import { ScriptReviewStep } from "../../../src/features/review/model/scriptReviewStepBuilder";

jest.mock("lucide-react-native", () => ({
  ArrowRight: "ArrowRight",
  CheckCircle2: "CheckCircle2",
  RotateCcw: "RotateCcw",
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
      correctSerto: "ܒ",
      correctSound: "b",
      correctNameLat: "Beth",
      skillPillar: "serto_reading",
      repetitions: 1,
      lapses: 1,
      isRetry: true,
    };

    const { getByText } = await render(
      <ScriptReviewPromptCard step={step} silentMode={false} onManualPlay={jest.fn()} />
    );
    expect(getByText("Klank: b")).toBeTruthy();
  });

  test("shows Goed hersteld! for a correct retry with 0 XP and formats script answer cleanly", async () => {
    const { getByText, queryByText } = await render(
      <QuizFeedbackDock
        isCorrect
        isRetry
        earnedXp={0}
        scriptContext="follow_preference"
        onNext={jest.fn()}
      />
    );
    expect(getByText("Goed hersteld!")).toBeTruthy();
    expect(queryByText("Goed! +0 XP")).toBeNull();

    const { getByText: getWrongText } = await render(
      <QuizFeedbackDock
        isCorrect={false}
        earnedXp={0}
        scriptCorrectAnswer={{ serto: "ܒ", sound: "b", nameLat: "" }}
        scriptContext="force_serto"
        onNext={jest.fn()}
      />
    );
    expect(getWrongText(/\(b\)/)).toBeTruthy();
  });

  test("keeps QuizFeedbackDock visual text clean while exposing earnedXp in accessibilityLabel", async () => {
    const { getByText, queryByText } = await render(
      <QuizFeedbackDock
        isCorrect
        earnedXp={8}
        scriptContext="follow_preference"
        onNext={jest.fn()}
      />
    );
    const visualNode = getByText("Goed!");
    expect(visualNode.props.accessibilityLabel).toBe("Goed! +8 XP");
    expect(queryByText("Goed! +8 XP")).toBeNull();

    const { getByText: getNoteText } = await render(
      <QuizFeedbackDock
        isCorrect
        earnedXp={10}
        feedbackNote="Perfecte zin!"
        scriptContext="follow_preference"
        onNext={jest.fn()}
      />
    );
    expect(getNoteText("Perfecte zin!").props.accessibilityLabel).toBe("Perfecte zin!, +10 XP");
  });
});
