import React from "react";
import { render } from "@testing-library/react-native";
import { QuizFeedbackDock } from "../../../src/features/quiz/components/QuizFeedbackDock";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  CheckCircle2: () => null,
  RotateCcw: () => null,
  Volume2: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerNotificationHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

const WORD = {
  id: "w_slomo",
  suraytSerto: "ܫܠܳܡܳܐ",
  suraytLat: "shlomo",
  translationNl: "hallo",
};

const DIALOGUE = {
  suraytSerto: "ܫܠܳܡܳܐ",
  suraytLat: "shlomo",
  translationNl: "hallo",
} as never;

describe("QuizFeedbackDock script preference", () => {
  beforeEach(() => {
    useAppStore.setState({ scriptMode: "dual" });
  });

  test("latin_only word feedback omits Serto and keeps Latin with Dutch", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const { queryByText, getByText } = await render(
      <QuizFeedbackDock
        isCorrect={false}
        earnedXp={0}
        word={WORD as never}
        scriptContext="follow_preference"
        onNext={jest.fn()}
      />
    );

    expect(queryByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeNull();
    expect(getByText(/shlomo/)).toBeTruthy();
    expect(getByText(/hallo/)).toBeTruthy();
  });

  test("serto_only word feedback keeps Serto and omits Latin", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const { queryByText, getByText } = await render(
      <QuizFeedbackDock
        isCorrect={false}
        earnedXp={0}
        word={WORD as never}
        scriptContext="follow_preference"
        onNext={jest.fn()}
      />
    );

    expect(getByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeTruthy();
    expect(queryByText(/shlomo/)).toBeNull();
    expect(getByText(/hallo/)).toBeTruthy();
  });

  test("forced Serto word feedback keeps Serto even under latin_only", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const { getByText } = await render(
      <QuizFeedbackDock
        isCorrect={false}
        earnedXp={0}
        word={WORD as never}
        scriptContext="force_serto"
        onNext={jest.fn()}
      />
    );
    expect(getByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeTruthy();
  });

  test("script answer feedback always stays Serto", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const { getByText } = await render(
      <QuizFeedbackDock
        isCorrect={false}
        earnedXp={0}
        scriptCorrectAnswer={{ serto: "ܒ", sound: "b", nameLat: "Beth" }}
        scriptContext="force_serto"
        onNext={jest.fn()}
      />
    );
    expect(getByText(/Beth/)).toBeTruthy();
  });

  test("dialogue recap follows latin_only", async () => {
    useAppStore.setState({ scriptMode: "latin_only" });
    const { getByText, queryByText } = await render(
      <QuizFeedbackDock
        isCorrect
        earnedXp={0}
        dialogueSentence={DIALOGUE}
        scriptContext="follow_preference"
        onNext={jest.fn()}
      />
    );
    expect(getByText("shlomo")).toBeTruthy();
    expect(queryByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeNull();
  });

  test("dialogue recap follows serto_only", async () => {
    useAppStore.setState({ scriptMode: "serto_only" });
    const { getByText, queryByText } = await render(
      <QuizFeedbackDock
        isCorrect
        earnedXp={0}
        dialogueSentence={DIALOGUE}
        scriptContext="follow_preference"
        onNext={jest.fn()}
      />
    );
    expect(getByText("\u2009ܫܠܳܡܳܐ\u2009")).toBeTruthy();
    expect(queryByText("shlomo")).toBeNull();
  });
});
