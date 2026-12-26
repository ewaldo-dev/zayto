import React from "react";
import { Dimensions, StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import ReviewLobbyScreen from "../../../src/features/review/ReviewLobbyScreen";

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  ArrowRight: () => null,
  BookOpen: () => null,
  CheckCircle2: () => null,
  ChevronDown: () => null,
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
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: () => undefined,
}));

jest.mock("../../../src/components/exercises/SpeakingQueueBanner", () => ({
  SpeakingQueueBanner: () => null,
}));

jest.mock("../../../src/engine/tracker", () => ({
  syncUserStatsFromDb: jest.fn(),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  analyticsRepository: {
    getVocabularyBreakdown: () => ({
      dueNowCount: 0,
      learningCount: 10,
      reviewCount: 0,
      masteredCount: 0,
    }),
    getStruggleWords: () => [],
    getDueScriptReviewCount: () => 0,
    getScriptLearnedCount: () => 0,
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
  },
}));

describe("ReviewLobbyScreen responsive layout", () => {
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
    const btnTextStyle = StyleSheet.flatten(getByText("Vroeg herhalen (10 woorden)").props.style);

    expect(cardStyle.padding).toBe(16);
    expect(btnStyle.minHeight).toBe(44);
    expect(btnStyle.paddingVertical).toBe(10);
    expect(btnTextStyle.flexShrink).toBe(1);
    expect(btnTextStyle.textAlign).toBe("center");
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

    expect(cardStyle.padding).toBe(22);
    dimsSpy.mockRestore();
  });
});
