import React from "react";
import { AppState } from "react-native";
import { render, act } from "@testing-library/react-native";
import { makeStreakMoment } from "../../helpers/streakMomentFixture";
import { useAppStore } from "../../../src/store/useAppStore";
import { maybeRequestStoreReview } from "../../../src/features/store-review/engine/storeReviewService";
import { useStoreReviewPrompt } from "../../../src/features/store-review/hooks/useStoreReviewPrompt";
import { STORE_REVIEW_PROMPT_DELAY_MS } from "../../../src/features/store-review/model/storeReviewPolicy";

const mockListeners: Record<string, (() => void)[]> = {};
const mockIsFocused = jest.fn(() => true);
const mockAddListener = jest.fn((event: string, cb: () => void) => {
  mockListeners[event] = mockListeners[event] ?? [];
  mockListeners[event].push(cb);
  return () => {
    mockListeners[event] = (mockListeners[event] ?? []).filter((fn) => fn !== cb);
  };
});

jest.mock("expo-router", () => ({
  useNavigation: () => ({
    isFocused: mockIsFocused,
    addListener: mockAddListener,
  }),
}));

jest.mock("../../../src/features/store-review/engine/storeReviewService", () => ({
  maybeRequestStoreReview: jest.fn(async () => true),
}));

const mockedMaybeRequestStoreReview = maybeRequestStoreReview as jest.Mock;

function Probe({ eligible }: { eligible: boolean }) {
  useStoreReviewPrompt({ eligible, moment: "chapter_or_phase_exam_passed" });
  return null;
}

describe("useStoreReviewPrompt", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockListeners.focus = [];
    mockListeners.blur = [];
    mockIsFocused.mockReturnValue(true);
    Object.defineProperty(AppState, "currentState", { value: "active", configurable: true });
    useAppStore.setState({
      pendingLevelUp: null,
      showLevelUpModal: false,
      lastLevelUpActiveAtMs: null,
      feedbackModalOpen: false,
      feedbackSubmittedThisSession: false,
      activeStreakMoment: null,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("waits 1400ms before calling maybeRequestStoreReview once", async () => {
    const { rerender } = await render(<Probe eligible />);

    await act(async () => {
      jest.advanceTimersByTime(STORE_REVIEW_PROMPT_DELAY_MS - 1);
    });
    expect(mockedMaybeRequestStoreReview).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(mockedMaybeRequestStoreReview).toHaveBeenCalledTimes(1);

    await rerender(<Probe eligible />);
    await act(async () => {
      jest.advanceTimersByTime(STORE_REVIEW_PROMPT_DELAY_MS);
    });
    expect(mockedMaybeRequestStoreReview).toHaveBeenCalledTimes(1);
  });

  test("cancels timer on unmount before delay completes", async () => {
    const { unmount } = await render(<Probe eligible />);

    await act(async () => {
      jest.advanceTimersByTime(STORE_REVIEW_PROMPT_DELAY_MS - 200);
    });
    await unmount();

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(mockedMaybeRequestStoreReview).not.toHaveBeenCalled();
  });

  test("permanently suppresses prompt when LevelUpModal is opened and dismissed during wait", async () => {
    await render(<Probe eligible />);

    await act(async () => {
      jest.advanceTimersByTime(400);
      useAppStore.setState({ showLevelUpModal: true, lastLevelUpActiveAtMs: Date.now() });
      useAppStore.setState({ showLevelUpModal: false, lastLevelUpActiveAtMs: Date.now() });
      jest.advanceTimersByTime(STORE_REVIEW_PROMPT_DELAY_MS * 2);
    });

    expect(mockedMaybeRequestStoreReview).not.toHaveBeenCalled();
  });

  test("permanently suppresses prompt when feedback modal opens and closes without submitting", async () => {
    await render(<Probe eligible />);

    await act(async () => {
      jest.advanceTimersByTime(300);
      useAppStore.getState().setFeedbackModalOpen(true);
      useAppStore.getState().setFeedbackModalOpen(false);
      jest.advanceTimersByTime(STORE_REVIEW_PROMPT_DELAY_MS * 2);
    });

    expect(mockedMaybeRequestStoreReview).not.toHaveBeenCalled();
  });

  test.each([
    ["opens during the wait", 300],
    ["is already open", 0],
  ])("permanently suppresses prompt when the streak screen %s", async (_name, openAtMs) => {
    const openStreak = () => useAppStore.setState({ activeStreakMoment: makeStreakMoment() });
    if (openAtMs === 0) openStreak();
    await render(<Probe eligible />);
    await act(async () => {
      jest.advanceTimersByTime(openAtMs);
      openStreak();
      useAppStore.setState({ activeStreakMoment: null });
      jest.advanceTimersByTime(STORE_REVIEW_PROMPT_DELAY_MS * 2);
    });
    expect(mockedMaybeRequestStoreReview).not.toHaveBeenCalled();
  });

  test("permanently suppresses prompt on blur even after navigating back and refocusing", async () => {
    const { rerender } = await render(<Probe eligible />);

    await act(async () => {
      jest.advanceTimersByTime(300);
      for (const cb of mockListeners.blur) cb();
      for (const cb of mockListeners.focus) cb();
    });

    await rerender(<Probe eligible={false} />);
    await rerender(<Probe eligible />);

    await act(async () => {
      jest.advanceTimersByTime(STORE_REVIEW_PROMPT_DELAY_MS * 2);
    });

    expect(mockedMaybeRequestStoreReview).not.toHaveBeenCalled();
  });
});
