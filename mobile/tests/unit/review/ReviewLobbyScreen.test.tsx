import React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import ReviewLobbyScreen from "../../../src/features/review/ReviewLobbyScreen";
import { useAppStore } from "../../../src/store/useAppStore";
import { useBesidePath } from "../../helpers/besidePath";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { preventOrphanWrap } from "../../../src/theme/typography";

const mockCreateElement = React.createElement;
const mockPush = jest.fn();
let mockStruggleWords: { id: string }[] = [];

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  ArrowRight: () => null,
  BookOpen: () => null,
  CheckCircle2: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  ChevronUp: () => null,
  Compass: () => null,
  Home: () => null,
  Layers: () => null,
  PenLine: () => null,
  RotateCcw: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  BarChart3: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: () => undefined,
}));

jest.mock("../../../src/components/exercises/SpeakingQueueBanner", () => ({
  SpeakingQueueBanner: () => mockCreateElement("speaking-queue"),
}));

jest.mock("../../../src/engine/tracker", () => ({
  syncUserStatsFromDb: jest.fn(),
}));

const mockBreakdown = {
  dueNowCount: 0,
  learningCount: 10,
  reviewCount: 0,
  almostMasteredCount: 0,
  masteredCount: 0,
};
let mockScriptLearnedCount = 0;
let mockParadigmLearnedCount = 0;
const mockSaveUserPreferences = jest.fn();

jest.mock("../../../src/core/db/repositories", () => ({
  analyticsRepository: {
    getVocabularyBreakdown: () => mockBreakdown,
    countStruggleWords: (limit: number) => Math.min(limit, mockStruggleWords.length),
    getDueScriptReviewCount: () => 0,
    getScriptLearnedCount: () => mockScriptLearnedCount,
    getDueParadigmReviewCount: () => 0,
    getParadigmLearnedCount: () => mockParadigmLearnedCount,
  },
  examRepository: {
    getResult: () => null,
  },
  speakingProgressRepository: {
    getTrackedSummaryByKinds: () => ({ unspokenCount: 0, skippedCount: 0, pendingCount: 0 }),
  },
  studyContentRepository: {
    isScriptPhaseSkipped: () => false,
    getScriptLessonProgress: () => ({}),
    getScriptRoundProgress: () => ({}),
  },
  userPreferencesRepository: {
    saveUserPreferences: (...args: unknown[]) => mockSaveUserPreferences(...args),
  },
}));

describe("ReviewLobbyScreen responsive layout", () => {
  const theme = buildSuryoyeTheme("light");

  beforeEach(() => {
    mockBreakdown.dueNowCount = 0;
    mockBreakdown.learningCount = 10;
    mockBreakdown.reviewCount = 0;
    mockBreakdown.masteredCount = 0;
    mockScriptLearnedCount = 0;
    mockParadigmLearnedCount = 0;
    mockSaveUserPreferences.mockReset();
    mockSaveUserPreferences.mockImplementation((preferences: unknown) => preferences);
    useAppStore.setState({ reviewSilentMode: false });
  });

  test("offers the speaking round, except to a learner who only reads and writes", async () => {
    const draw = async () => {
      const view = await render(<ReviewLobbyScreen />);
      const text = JSON.stringify(view.toJSON());
      await view.unmount();
      return text;
    };
    useBesidePath();
    expect(await draw()).toContain("speaking-queue");
    useAppStore.setState({ learningGoal: "read_write" });
    expect(await draw()).not.toContain("speaking-queue");
    jest.restoreAllMocks();
    // The current path knows no goal.
    expect(await draw()).toContain("speaking-queue");
    useAppStore.setState({ learningGoal: "speak" });
  });

  test("applies compact spacing and flexShrink on button text at 320x533 viewport", async () => {
    const dimsSpy = jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 320,
      height: 533,
      scale: 1.5,
      fontScale: 1,
    });

    const { getByTestId, getByText } = await render(<ReviewLobbyScreen />);
    const cardStyle = StyleSheet.flatten(getByTestId("review-caught-up-card").props.style);
    const btnStyle = StyleSheet.flatten(getByTestId("review-early-btn").props.style);
    const btnTextStyle = StyleSheet.flatten(getByText("Vroeg herhalen").props.style);

    expect(cardStyle.padding).toBe(16);
    expect(btnStyle.minHeight).toBe(44);
    expect(btnStyle.paddingVertical).toBe(10);
    expect(btnTextStyle.flexShrink).toBe(1);
    expect(btnTextStyle.textAlign).toBe("center");
    expect(getByTestId("review-early-meta").props.children).toEqual([
      "Korte ronde van ",
      10,
      " ",
      "woorden",
    ]);
    dimsSpy.mockRestore();
  });

  test("keeps normal card padding at 390x844 viewport", async () => {
    const dimsSpy = jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 390,
      height: 844,
      scale: 3,
      fontScale: 1,
    });

    const { getByTestId } = await render(<ReviewLobbyScreen />);
    const cardStyle = StyleSheet.flatten(getByTestId("review-caught-up-card").props.style);

    expect(cardStyle.padding).toBe(20);
    dimsSpy.mockRestore();
  });

  test("shows the empty card with its learn path action and help panel", async () => {
    mockPush.mockClear();
    mockBreakdown.learningCount = 0;

    const { getByTestId, getByText, queryByText } = await render(<ReviewLobbyScreen />);
    expect(getByTestId("review-empty-card")).toBeTruthy();

    await fireEvent.press(getByText("Naar leerpad"));
    expect(mockPush).toHaveBeenCalledWith("/(tabs)/learn");

    expect(queryByText(/nieuwe lessen volgen/)).toBeNull();
    await fireEvent.press(getByText("Hoe werkt Oefenen?"));
    expect(getByText(/nieuwe lessen volgen/)).toBeTruthy();
  });

  test("starts a struggle session from the struggle words card", async () => {
    mockPush.mockClear();
    mockStruggleWords = [{ id: "w1" }, { id: "w2" }];

    const { getByText } = await render(<ReviewLobbyScreen />);
    await fireEvent.press(getByText("Moeilijke woorden (2)"));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/review-session",
      params: { mode: "struggle", silent: "0" },
    });
    await fireEvent.press(getByText("Moeilijke woorden (2)"));
    expect(mockPush).toHaveBeenCalledTimes(1);
    mockStruggleWords = [];
  });

  test("uses singular and combined grammar for caught-up body and meta copy", async () => {
    mockBreakdown.learningCount = 1;
    const singular = await render(<ReviewLobbyScreen />);
    expect(
      singular.getByText(preventOrphanWrap("Je geleerde woord zit fris in je geheugen."))
    ).toBeTruthy();
    expect(singular.getByTestId("review-early-meta").props.children).toEqual([
      "Korte ronde van ",
      1,
      " ",
      "woord",
    ]);
    await singular.unmount();

    mockBreakdown.learningCount = 1;
    mockScriptLearnedCount = 1;
    const combinedOne = await render(<ReviewLobbyScreen />);
    expect(
      combinedOne.getByText(
        preventOrphanWrap("1 geleerd woord en 1 teken zitten fris in je geheugen.")
      )
    ).toBeTruthy();
    await combinedOne.unmount();

    mockBreakdown.learningCount = 462;
    mockScriptLearnedCount = 38;
    const combinedMany = await render(<ReviewLobbyScreen />);
    expect(
      combinedMany.getByText(
        preventOrphanWrap("462 geleerde woorden en 38 tekens zitten fris in je geheugen.")
      )
    ).toBeTruthy();
    await combinedMany.unmount();
  });

  test.each([
    [0, 0, 1, "Je geoefende rijtje zit fris in je geheugen."],
    [0, 0, 4, "Al je 4 geoefende rijtjes zitten fris in je geheugen."],
    [0, 1, 0, "Je geoefende teken zit fris in je geheugen."],
    [0, 3, 1, "3 tekens en 1 rijtje zitten fris in je geheugen."],
    [5, 3, 2, "5 geleerde woorden, 3 tekens en 2 rijtjes zitten fris in je geheugen."],
  ])("names %i words, %i letters, and %i paradigms", async (words, script, paradigms, body) => {
    mockBreakdown.learningCount = words;
    mockScriptLearnedCount = script;
    mockParadigmLearnedCount = paradigms;
    const view = await render(<ReviewLobbyScreen />);
    expect(view.getByText(preventOrphanWrap(body))).toBeTruthy();
  });

  test("with only paradigms the button opens the paradigm overview, not the alphabet", async () => {
    mockPush.mockClear();
    mockBreakdown.learningCount = 0;
    mockParadigmLearnedCount = 2;
    const { getByText, queryByText } = await render(<ReviewLobbyScreen />);
    expect(queryByText("Alfabet oefenen")).toBeNull();
    await fireEvent.press(getByText("Rijtjes bekijken"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(tabs)/dictionary",
      params: { section: "surcofo" },
    });
  });

  test("switches sound pill from elevated (Geluid aan) to primary (Stil oefenen) and persists", async () => {
    const { getByTestId, getByText } = await render(<ReviewLobbyScreen />);
    const pill = getByTestId("review-sound-pill");

    expect(getByText("Geluid aan")).toBeTruthy();
    expect(StyleSheet.flatten(pill.props.style).backgroundColor).toBe(theme.surfaceElevated);

    await fireEvent.press(pill);

    expect(mockSaveUserPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ reviewSilentMode: true })
    );
    expect(useAppStore.getState().reviewSilentMode).toBe(true);
    expect(getByText("Stil oefenen")).toBeTruthy();
    expect(StyleSheet.flatten(getByTestId("review-sound-pill").props.style).backgroundColor).toBe(
      theme.primarySoft
    );
  });

  test("keeps sound pill unchanged when persisting silent mode fails", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveUserPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });

    const { getByTestId, getByText } = await render(<ReviewLobbyScreen />);
    await fireEvent.press(getByTestId("review-sound-pill"));

    expect(useAppStore.getState().reviewSilentMode).toBe(false);
    expect(getByText("Geluid aan")).toBeTruthy();

    warnSpy.mockRestore();
  });
});
