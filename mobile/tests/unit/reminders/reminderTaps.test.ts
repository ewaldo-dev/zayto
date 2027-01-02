import React from "react";
import { render } from "@testing-library/react-native";
import type { LearningNextAction } from "../../../src/engine/learningProgressModel";
import { readReminderDestination } from "../../../src/features/reminders/engine/reminderTapEngine";
import { useRenewedPath } from "../../helpers/renewedPath";
import { ReminderTapHandler } from "../../../src/features/reminders/components/ReminderTapHandler";

const mockNavigate = jest.fn();
const mockRouter = { navigate: mockNavigate };
let mockSegments: string[] = ["(tabs)"];
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useSegments: () => mockSegments,
}));
let mockTap: (() => void) | null = null;
const mockStop = jest.fn();
jest.mock("../../../src/features/reminders/engine/reminderService", () => ({
  subscribeToReminderTaps: (onTap: () => void) => {
    mockTap = onTap;
    return mockStop;
  },
}));

let mockOnboarding = { completed: true, legalAcceptedAt: "2026-01-01" as string | null };
let mockWelcomeBack = false;
let mockPathNotice = false;
let mockDue = 0;
let mockParadigmDue = 0;
let mockAction: LearningNextAction | null = null;
jest.mock("../../../src/engine/learningProgress", () => ({
  resolveLearningProgress: () => ({ primaryAction: mockAction }),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  analyticsRepository: {
    countDueWords: () => mockDue,
    getDueScriptReviewCount: () => 0,
    getDueParadigmReviewCount: () => mockParadigmDue,
  },
  examRepository: { getAllResults: () => ({}), getActiveSessionSummaries: () => [] },
  learningStartRepository: {
    isNoticePending: () => mockPathNotice,
    getStartPhaseId: () => null,
  },
  lessonRepository: { getAllWithProgress: () => [] },
  progressBackupRepository: { isWelcomeBackPending: () => mockWelcomeBack },
  studyContentRepository: {
    getOnboardingPreferences: () => mockOnboarding,
    getScriptLessonProgress: () => ({}),
    getScriptRoundProgress: () => ({}),
    getLastCourseRound: () => null,
    isScriptPhaseSkipped: () => false,
  },
}));

const action = (value: unknown) => value as LearningNextAction;
const LESSON = action({ kind: "lesson", lesson: { id: "lesson_03_slomo" } });

beforeEach(() => {
  jest.clearAllMocks();
  mockSegments = ["(tabs)"];
  mockOnboarding = { completed: true, legalAcceptedAt: "2026-01-01" };
  mockWelcomeBack = false;
  mockPathNotice = false;
  mockDue = 0;
  mockParadigmDue = 0;
  mockAction = LESSON;
});

describe("reminder taps", () => {
  test("opens due reviews first, then the next lesson", () => {
    expect(readReminderDestination(["(tabs)"])).toEqual({
      pathname: "/lesson/[id]",
      params: { id: "lesson_03_slomo" },
    });
    mockAction = action({ kind: "script_lesson", lesson: { id: "script_02" } });
    expect(readReminderDestination([])).toMatchObject({ params: { id: "script_02" } });
    mockDue = 3;
    expect(readReminderDestination(["settings"])).toMatchObject({ pathname: "/review-session" });
    mockDue = 0;
    mockParadigmDue = 1;
    expect(readReminderDestination(["settings"])).toMatchObject({ pathname: "/review-session" });
  });

  test.each(["resume_exam", "expired_exam", "script_phase_exam", "chapter_exam", "completed"])(
    "opens the learning path instead of %s",
    (kind) => {
      mockAction = action({ kind });
      expect(readReminderDestination(["(tabs)"])).toBe("/(tabs)/learn");
    }
  );

  test("stays put during onboarding and welcome back", () => {
    mockOnboarding = { completed: false, legalAcceptedAt: null };
    expect(readReminderDestination([])).toBeNull();
    mockOnboarding = { completed: true, legalAcceptedAt: "2026-01-01" };
    mockWelcomeBack = true;
    expect(readReminderDestination([])).toBeNull();
  });

  test("stays put while the notice about the renewed path waits or is open", () => {
    useRenewedPath();
    expect(readReminderDestination([])).not.toBeNull();
    expect(readReminderDestination(["path-renewed"])).toBeNull();
    mockPathNotice = true;
    expect(readReminderDestination(["(tabs)"])).toBeNull();
    jest.restoreAllMocks();
    // The live path never asks.
    expect(readReminderDestination(["(tabs)"])).not.toBeNull();
  });

  test.each([
    [["lesson", "[id]"]],
    [["review-session"]],
    [["exam", "[key]"]],
    [["alphabet", "exam"]],
    [["chapter-story", "[id]"]],
    [["reading", "[id]"]],
    [["paradigms", "practice", "[id]"]],
    [["reminder-offer"]],
  ])("never leaves an open session: %j", (segments) => {
    expect(readReminderDestination(segments)).toBeNull();
  });

  test("leaves the paradigm overview, where nothing is running", () => {
    expect(readReminderDestination(["paradigms", "[group]"])).not.toBeNull();
  });

  test("waits until the app is ready and then uses the current route", async () => {
    const handler = (isReady: boolean) => React.createElement(ReminderTapHandler, { isReady });
    const view = await render(handler(false));
    expect(mockTap).toBeNull();
    await view.rerender(handler(true));
    mockTap?.();
    expect(mockNavigate).toHaveBeenCalledTimes(1);

    mockSegments = ["lesson", "[id]"];
    await view.rerender(handler(true));
    mockTap?.();
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    await view.unmount();
    expect(mockStop).toHaveBeenCalledTimes(1);
  });
});
