import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  EXAM_LEVEL_SAVE_FAILED_NL,
  type ExamLevel,
} from "../../../src/core/config/examLevelOptions";
import { ExamReportView } from "../../../src/features/exam/components/ExamReportView";
import { useAppStore } from "../../../src/store/useAppStore";

const mockSave = jest.fn();
jest.mock("../../../src/core/db/repositories", () => ({
  userPreferencesRepository: { saveUserPreferences: (...args: unknown[]) => mockSave(...args) },
}));

jest.mock("../../../src/features/store-review/hooks/useStoreReviewPrompt", () => ({
  useStoreReviewPrompt: jest.fn(),
}));

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockBack = jest.fn();

function renderFailedStrict(examLevel: ExamLevel = "strict") {
  return render(
    <ExamReportView
      examTitle="Fasetoets 2"
      evaluation={{
        totalCorrect: 16,
        totalQuestions: 20,
        totalPct: 80,
        passed: false,
        pillarScores: [],
        missedWordIds: [],
        missedQuestions: [],
      }}
      examLevel={examLevel}
      canChangeExamLevel
      isOutcomeSaved
      abortReason={null}
      onStartRemediation={jest.fn()}
      onBack={mockBack}
    />
  );
}

describe("changing the level from a failed result", () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockSave.mockReset();
    mockSave.mockImplementation((preferences: unknown) => preferences);
    useAppStore.setState({ examLevel: "strict" });
  });

  test("confirms the choice for the next attempt and leaves this result alone", async () => {
    const view = await renderFailedStrict();
    await fireEvent.press(view.getByText("Toetsnorm aanpassen"));
    // The sheet counts in the size of this exam, so it needs no example.
    expect(view.getByText("15 van de 20 goed")).toBeTruthy();
    expect(view.queryByText(/Voorbeeld/)).toBeNull();
    await fireEvent.press(view.getByText("Normaal (75%)"));

    expect(useAppStore.getState().examLevel).toBe("normal");
    expect(view.queryByText("15 van de 20 goed")).toBeNull();
    expect(view.getByText("80% goed, nodig op streng: 18")).toBeTruthy();
    expect(view.getByText("Volgende poging: Normaal (wijzigen)")).toBeTruthy();
    expect(view.getByText("Oefen mijn fouten (5 vragen)")).toBeTruthy();
  });

  test("a failed save changes nothing and keeps the sheet open", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSave.mockImplementation(() => {
      throw new Error("disk full");
    });
    const view = await renderFailedStrict();
    await fireEvent.press(view.getByText("Toetsnorm aanpassen"));
    await fireEvent.press(view.getByText("Normaal (75%)"));
    expect(useAppStore.getState().examLevel).toBe("strict");
    expect(view.getByText("15 van de 20 goed")).toBeTruthy();
    expect(view.getByText(EXAM_LEVEL_SAVE_FAILED_NL)).toBeTruthy();

    await fireEvent(view.getByText("15 van de 20 goed"), "requestClose");
    await fireEvent.press(view.getByText("Toetsnorm aanpassen"));
    expect(view.queryByText(EXAM_LEVEL_SAVE_FAILED_NL)).toBeNull();
    warnSpy.mockRestore();
  });

  test("Android back closes the sheet and stays on the result", async () => {
    const view = await renderFailedStrict();
    await fireEvent.press(view.getByText("Toetsnorm aanpassen"));
    await fireEvent(view.getByText("15 van de 20 goed"), "requestClose");
    expect(view.queryByText("15 van de 20 goed")).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
    expect(view.getByText("80% goed, nodig op streng: 18")).toBeTruthy();
  });

  test("the button is a full touch target", async () => {
    const view = await renderFailedStrict();
    const button = view.getByRole("button", { name: "Toetsnorm aanpassen" });
    expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(48);
  });
});
