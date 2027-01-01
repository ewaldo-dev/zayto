import { BackHandler, Platform } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import {
  streakMomentRepository,
  storeReviewRepository,
  trackerRepository,
} from "../../../src/core/db/repositories";
import { isPostSessionOfferDue } from "../../../src/features/post-session/engine/postSessionOfferEngine";
import {
  dropStreakMoment,
  finishStreakMoment,
  isStreakMomentNext,
} from "../../../src/features/streak-moment/engine/streakMomentEngine";
import { useResultDayLine } from "../../../src/features/streak-moment/hooks/useResultDayLine";
import { useSummaryExit } from "../../../src/features/streak-moment/hooks/useSummaryExit";
import { toLocalIsoDate } from "../../../src/core/utils/localDate";
import { useAppStore } from "../../../src/store/useAppStore";

const mockSetOptions = jest.fn();
jest.mock("expo-router", () => ({
  useNavigation: () => ({ setOptions: mockSetOptions }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => effect(), [effect]);
  },
}));
jest.mock("../../../src/core/db/repositories", () => ({
  streakMomentRepository: { getLastShownIso: jest.fn(), markShown: jest.fn() },
  storeReviewRepository: { getState: jest.fn() },
  trackerRepository: { getStatsSnapshot: jest.fn(), countActiveLearningDays: jest.fn() },
}));
jest.mock("../../../src/features/post-session/engine/postSessionOfferEngine", () => ({
  isPostSessionOfferDue: jest.fn(),
}));

const store = () => useAppStore.getState();
const isOpen = () => store().activeStreakMoment !== null;

const originalOs = Platform.OS;
const setOs = (value: string) =>
  Object.defineProperty(Platform, "OS", { configurable: true, value });
let backListeners: (() => boolean)[] = [];
let backSpy: jest.SpyInstance;
/** Android asks the newest listener first. */
const pressBack = () => [...backListeners].reverse().some((listener) => listener());

beforeEach(() => {
  jest.clearAllMocks();
  setOs("android");
  backListeners = [];
  backSpy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    const listener = handler as () => boolean;
    backListeners.push(listener);
    return { remove: () => void (backListeners = backListeners.filter((l) => l !== listener)) };
  });
  const today = toLocalIsoDate();
  jest.mocked(streakMomentRepository.getLastShownIso).mockReturnValue(null);
  jest.mocked(storeReviewRepository.getState).mockReturnValue({
    lastPromptedAtMs: null,
    promptCount: 0,
    manualReviewOpenedAtMs: null,
  });
  jest.mocked(trackerRepository.countActiveLearningDays).mockReturnValue(3);
  jest.mocked(trackerRepository.getStatsSnapshot).mockReturnValue({
    totalXp: 60,
    todayXp: 20,
    todayReviews: 4,
    currentStreak: 3,
    longestStreak: 3,
    restDays: 0,
    practicedToday: true,
    coveredDates: [],
    lastActiveDateIso: today,
  });
  jest.mocked(isPostSessionOfferDue).mockReturnValue(false);
  useAppStore.setState({
    streakMoment: { armed: true, earned: true },
    activeStreakMoment: null,
    pendingLevelUp: null,
    showLevelUpModal: false,
    currentStreak: 3,
    practicedToday: true,
  });
});

afterEach(() => {
  dropStreakMoment();
  setOs(originalOs);
  backSpy.mockRestore();
});

const mountExit = (isActive = true, onBack = jest.fn()) =>
  renderHook(
    (props: { isActive: boolean }) => useSummaryExit({ isActive: props.isActive, onBack }),
    { initialProps: { isActive } }
  );

describe("useSummaryExit", () => {
  test("holds the chosen action until the streak screen is closed, then runs it once", async () => {
    const action = jest.fn();
    const { result } = await mountExit();
    await act(async () => result.current.leave(action));
    expect(isOpen()).toBe(true);
    expect(store().activeStreakMoment).toMatchObject({ kind: "daily", currentStreak: 3 });
    expect(streakMomentRepository.markShown).toHaveBeenCalledWith(toLocalIsoDate());
    expect(action).not.toHaveBeenCalled();

    await act(async () => finishStreakMoment());
    await act(async () => finishStreakMoment());
    expect(isOpen()).toBe(false);
    expect(action).toHaveBeenCalledTimes(1);
  });

  test("the screen is gone before the action runs", async () => {
    const seen: boolean[] = [];
    const { result } = await mountExit();
    await act(async () => result.current.leave(() => seen.push(isOpen())));
    await act(async () => finishStreakMoment());
    expect(seen).toEqual([false]);
  });

  test("runs the action straight away when nothing is due", async () => {
    useAppStore.setState({ streakMoment: { armed: false, earned: false } });
    const action = jest.fn();
    const { result } = await mountExit();
    await act(async () => result.current.leave(action));
    expect(action).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
  });

  test("a second tap on the result changes nothing, whatever button it hits", async () => {
    const first = jest.fn();
    const second = jest.fn();
    const { result } = await mountExit();
    await act(async () => {
      result.current.leave(first);
      result.current.leave(second);
    });
    expect(second).not.toHaveBeenCalled();
    expect(streakMomentRepository.markShown).toHaveBeenCalledTimes(1);
    await act(async () => finishStreakMoment());
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  test("an action that throws leaves no screen behind and is not tried again", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const action = jest.fn(() => {
      throw new Error("no route");
    });
    const { result } = await mountExit();
    await act(async () => result.current.leave(action));
    const finishSafely = () => {
      try {
        finishStreakMoment();
      } catch {
        // Whether the error is reported or passed on is up to the engine.
      }
    };
    await act(async () => finishSafely());
    await act(async () => finishSafely());
    expect(action).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
    warn.mockRestore();
  });

  test("a changed route drops the old action for good", async () => {
    const action = jest.fn();
    const { result } = await mountExit();
    await act(async () => result.current.leave(action));
    await act(async () => dropStreakMoment());
    await act(async () => finishStreakMoment());
    expect(isOpen()).toBe(false);
    expect(action).not.toHaveBeenCalled();
  });

  test.each<[string, () => void]>([
    [
      "reading",
      () =>
        jest.mocked(streakMomentRepository.getLastShownIso).mockImplementation(() => {
          throw new Error("database is locked");
        }),
    ],
    [
      "storing",
      () =>
        jest.mocked(streakMomentRepository.markShown).mockImplementationOnce(() => {
          throw new Error("disk full");
        }),
    ],
  ])("a failure while %s never traps the learner on the result", async (_name, breakIt) => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    breakIt();
    const action = jest.fn();
    const { result } = await mountExit();
    await act(async () => result.current.leave(action));
    expect(action).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
    warn.mockRestore();
  });
});

describe("Android back and swipe back on a result", () => {
  test("back opens the streak screen first and then goes back once", async () => {
    const onBack = jest.fn();
    await mountExit(true, onBack);
    await act(async () => expect(pressBack()).toBe(true));
    expect(isOpen()).toBe(true);
    expect(onBack).not.toHaveBeenCalled();
    await act(async () => expect(pressBack()).toBe(true));
    await act(async () => finishStreakMoment());
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("back keeps its normal behaviour when nothing is due", async () => {
    useAppStore.setState({ streakMoment: { armed: false, earned: false } });
    const onBack = jest.fn();
    await mountExit(true, onBack);
    expect(pressBack()).toBe(false);
    expect(onBack).not.toHaveBeenCalled();
  });

  test("back is left alone during the session and after the result", async () => {
    const { rerender, unmount } = await mountExit(false);
    expect(pressBack()).toBe(false);
    await rerender({ isActive: true });
    expect(backListeners.length).toBeGreaterThan(0);
    await unmount();
    expect(backListeners).toHaveLength(0);
    expect(isOpen()).toBe(false);
  });

  test("swiping back on iOS waits while the streak screen is next, and works again after", async () => {
    setOs("ios");
    const { rerender } = await mountExit(false);
    expect(mockSetOptions).not.toHaveBeenCalledWith({ gestureEnabled: false });
    await rerender({ isActive: true });
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });
    await rerender({ isActive: false });
    expect(mockSetOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
  });

  test("swiping back on iOS stays on when nothing is due", async () => {
    setOs("ios");
    useAppStore.setState({ streakMoment: { armed: false, earned: false } });
    await mountExit(true);
    expect(mockSetOptions).not.toHaveBeenCalledWith({ gestureEnabled: false });
  });
});

describe("the streak line on the result", () => {
  const LINE = "Vandaag actief, reeks van 3 dagen";

  test("is hidden when the streak screen follows, also once that screen is open", async () => {
    const line = await renderHook(() => useResultDayLine());
    expect(line.result.current).toBeUndefined();
    const { result } = await mountExit();
    await act(async () => result.current.leave(jest.fn()));
    await line.rerender(undefined);
    expect(line.result.current).toBeUndefined();
  });

  test.each<[string, () => void]>([
    [
      "an offer goes first on day 2 or later",
      () => jest.mocked(isPostSessionOfferDue).mockReturnValue(true),
    ],
    [
      "the streak screen was already shown today",
      () =>
        jest.mocked(streakMomentRepository.getLastShownIso).mockReturnValue(toLocalIsoDate()),
    ],
    [
      "a level-up takes this session",
      () => useAppStore.setState({ streakMoment: { armed: false, earned: false } }),
    ],
  ])("stays when %s", async (_name, arrange) => {
    arrange();
    expect(isStreakMomentNext()).toBe(false);
    const line = await renderHook(() => useResultDayLine());
    expect(line.result.current).toBe(LINE);
  });

  test("looking never stores anything or spends the day", async () => {
    expect(isStreakMomentNext()).toBe(true);
    expect(isStreakMomentNext()).toBe(true);
    expect(streakMomentRepository.markShown).not.toHaveBeenCalled();
    expect(store().streakMoment.armed).toBe(true);
  });
});
