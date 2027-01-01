import { act, renderHook } from "@testing-library/react-native";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { dailyActivity } from "../../../src/db/schema";
import { toLocalIsoDate } from "../../../src/core/utils/localDate";
import {
  chapterStoryRepository,
  progressBackupRepository,
  reminderRepository,
  storeReviewRepository,
  streakMomentRepository,
  trackerRepository,
} from "../../../src/core/db/repositories";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { endSession, signalSessionEnd } from "../../../src/engine/sessionFeedback";
import {
  recordExerciseAttempt,
  recordLessonCompletion,
  recordStoryCompletionRewards,
} from "../../../src/engine/tracker";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { hydrateStoreFromReplacedProgress } from "../../../src/features/backup/engine/hydrateStoreFlags";
import {
  claimPostSessionOffer,
  isPostSessionOfferDue,
} from "../../../src/features/post-session/engine/postSessionOfferEngine";
import { useFirstLessonResultProgress } from "../../../src/features/post-session/hooks/useFirstLessonProgress";
import { usePostSessionOfferGate } from "../../../src/features/post-session/hooks/usePostSessionOfferGate";
import {
  dropStreakMoment,
  finishStreakMoment,
  isStreakMomentNext,
  leaveThroughStreakMoment,
} from "../../../src/features/streak-moment/engine/streakMomentEngine";
import { useResultDayLine } from "../../../src/features/streak-moment/hooks/useResultDayLine";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: jest.fn(),
}));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
const mockPush = jest.fn();
const mockRouter = { push: mockPush };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));

const NOON = new Date(2027, 0, 20, 12, 0);
type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
let db: TestDb;

const store = () => useAppStore.getState();
const isOpen = () => store().activeStreakMoment !== null;
const at = (date: Date) => jest.setSystemTime(date);
const dayBefore = (days: number) =>
  toLocalIsoDate(new Date(NOON.getFullYear(), NOON.getMonth(), NOON.getDate() - days));

/** Practised days before today, as days ago. */
function seedDays(...daysAgo: number[]) {
  for (const days of daysAgo) {
    db.insert(dailyActivity)
      .values({ dateIso: dayBefore(days), studySeconds: 60, reviewsCompleted: 5, xpEarned: 1 })
      .run();
  }
}

const answer = (isCorrect: boolean, isRetry = false) =>
  recordExerciseAttempt({
    itemId: "w1",
    skillPillar: "vocabulary",
    isCorrect,
    isRetry,
    responseTimeMs: 1000,
  });

/** One finished practice round without offers. */
async function practise(isCorrect = true) {
  await answer(isCorrect);
  endSession(isCorrect);
}

/** Leaves a result; true when the streak screen came first. Closes it again. */
function leave(action: () => void = () => undefined): boolean {
  leaveThroughStreakMoment(action);
  const wasOpen = isOpen();
  finishStreakMoment();
  return wasOpen;
}

const finishScriptLesson = (index = 0) =>
  completeScriptLessonSession({
    deck: { lesson: SCRIPT_LESSONS[index], steps: [], totalQuizQuestions: 10 } as never,
    finalCorrect: 10,
    finalSpeakBonusXp: 0,
    finalSpokenCount: 0,
    isSpeakingCatchUpMode: false,
    isRemediationMode: false,
    isWeakMode: false,
    allScriptItemIds: [],
    pendingSpeakPersist: Promise.resolve(),
  });

/** Ten right answers and the result, with the XP a learner really gets for it. */
async function playFirstScriptLesson() {
  for (let index = 0; index < 10; index += 1) {
    await recordExerciseAttempt({
      itemId: `letter_${index}`,
      itemType: "letter",
      skillPillar: "serto_reading",
      isCorrect: true,
      responseTimeMs: 1000,
    });
  }
  const { isEarned } = await finishScriptLesson();
  endSession(isEarned);
}

/** A new process knows only what SQLite holds. */
const restartApp = () =>
  useAppStore.setState({
    streakMoment: { armed: false, earned: false },
    activeStreakMoment: null,
    examLevelOfferArmed: false,
    reminderOfferArmed: false,
    saveOfferArmed: false,
  });

beforeEach(async () => {
  ({ db } = await createTestDrizzleDb());
  jest.mocked(getDb).mockReturnValue(db as never);
  // Only the calendar is fake, so promises and the deferred backup keep running.
  jest.useFakeTimers({
    now: NOON,
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
  mockPush.mockClear();
  restartApp();
  useAppStore.setState({
    totalXp: 0,
    todayXp: 0,
    currentStreak: 0,
    practicedToday: false,
    pendingLevelUp: null,
    showLevelUpModal: false,
    examLevel: "normal",
    reminder: reminderRepository.getState(),
    reminderDelivery: "askable",
    saveOffer: { shownCount: 0, lastShownAtMs: null },
    linkedProgressFile: null,
    lastManualExportAtMs: null,
  });
});

afterEach(() => {
  dropStreakMoment();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

afterAll(() => new Promise((resolve) => setTimeout(resolve, 100)));

describe("once a day", () => {
  test("the first session shows it, the second does not, the next day does", async () => {
    seedDays(2, 1);
    await practise();
    expect(leave()).toBe(true);
    await practise();
    expect(leave()).toBe(false);
    at(new Date(2027, 0, 21, 8, 0));
    await practise();
    expect(leave()).toBe(true);
  });

  test("carries the streak of this moment, also in a store that is behind", async () => {
    seedDays(3, 2, 1);
    await practise();
    useAppStore.setState({ currentStreak: 0, practicedToday: false });
    leaveThroughStreakMoment(() => undefined);
    expect(store().activeStreakMoment).toMatchObject({
      kind: "daily",
      currentStreak: 4,
      todayIso: "2027-01-20",
      isEarned: true,
    });
  });

  test("closing the app on the streak screen does not bring it back", async () => {
    seedDays(1);
    await practise();
    leaveThroughStreakMoment(() => undefined);
    expect(streakMomentRepository.getLastShownIso()).toBe("2027-01-20");
    restartApp();
    await practise();
    expect(leave()).toBe(false);
  });

  test("closing the app on the result leaves it for the next session of that day", async () => {
    seedDays(1);
    await practise();
    restartApp();
    expect(leave()).toBe(false);
    await practise();
    expect(leave()).toBe(true);
  });

  test("a return after a break is no first day", async () => {
    seedDays(9, 8);
    await practise();
    leaveThroughStreakMoment(() => undefined);
    expect(store().activeStreakMoment).toMatchObject({ kind: "return", currentStreak: 1 });
  });
});

describe("what counts as practice", () => {
  test("a round with only wrong answers shows nothing and keeps the day free", async () => {
    seedDays(1);
    await answer(false);
    await recordLessonCompletion(0, false);
    endSession(false);
    expect(store().practicedToday).toBe(true);
    expect(leave()).toBe(false);
    await practise();
    expect(leave()).toBe(true);
  });

  test("only correct retries count, without XP and without a laugh", async () => {
    seedDays(1);
    await answer(false);
    await answer(true, true);
    endSession(false);
    expect(store().todayXp).toBe(0);
    leaveThroughStreakMoment(() => undefined);
    expect(store().activeStreakMoment).toMatchObject({ isEarned: false, currentStreak: 2 });
  });

  test("reading a finished chapter story again counts", async () => {
    chapterStoryRepository.recordStoryCompletionWithXp("s1", 100, 25, dayBefore(1));
    chapterStoryRepository.recordStoryCompletionWithXp("s1", 100, 25);
    recordStoryCompletionRewards();
    endSession(true);
    expect(store().todayXp).toBe(0);
    expect(leave()).toBe(true);
  });

  test.each([true, false])("an exam (passed: %s) leaves it to the next practice", async (passed) => {
    seedDays(1);
    await answer(true);
    if (passed) endSession(true, "exam");
    else signalSessionEnd(false);
    expect(leave()).toBe(false);
    await practise();
    expect(leave()).toBe(true);
  });

  test("an exam also drops a streak screen that still waited", async () => {
    seedDays(1);
    await practise();
    expect(isStreakMomentNext()).toBe(true);
    signalSessionEnd(false);
    expect(isStreakMomentNext()).toBe(false);
  });
});

describe("the clock", () => {
  test("a session that ends before midnight and is left after it shows nothing", async () => {
    seedDays(1);
    at(new Date(2027, 0, 20, 23, 58));
    await practise();
    at(new Date(2027, 0, 21, 0, 3));
    expect(isStreakMomentNext()).toBe(false);
    expect(leave()).toBe(false);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();
    await practise();
    expect(leave()).toBe(true);
  });

  test("a session that runs past midnight belongs to the new day", async () => {
    seedDays(1);
    at(new Date(2027, 0, 20, 23, 50));
    await practise();
    expect(leave()).toBe(true);
    at(new Date(2027, 0, 20, 23, 58));
    await answer(true);
    at(new Date(2027, 0, 21, 0, 3));
    await answer(true);
    endSession(true);
    expect(leave()).toBe(true);
    expect(streakMomentRepository.getLastShownIso()).toBe("2027-01-21");
  });

  test("a trip west that starts the day over does not show it twice", async () => {
    seedDays(1);
    at(new Date(2027, 0, 21, 1, 0));
    await practise();
    expect(leave()).toBe(true);
    at(new Date(2027, 0, 20, 19, 0));
    await practise();
    expect(leave()).toBe(false);
  });

  test("a clock that was months ahead does not silence it after the repair", async () => {
    seedDays(1);
    at(new Date(2027, 5, 1, 12, 0));
    await practise();
    expect(leave()).toBe(true);
    at(NOON);
    await practise();
    expect(leave()).toBe(true);
    expect(streakMomentRepository.getLastShownIso()).toBe("2027-01-20");
  });
});

describe("level-up and offers", () => {
  const levelUp = { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 };

  test("a level-up takes the session, the next session gets the streak", async () => {
    seedDays(1);
    await answer(true);
    useAppStore.setState({ pendingLevelUp: levelUp });
    endSession(true);
    expect(store().showLevelUpModal).toBe(true);
    expect(isStreakMomentNext()).toBe(false);
    store().dismissLevelUp();
    expect(leave()).toBe(false);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();
    await practise();
    expect(leave()).toBe(true);
  });

  test("on the very first day a level-up comes over the result, and the streak after it", async () => {
    await playFirstScriptLesson();
    expect(store().totalXp).toBeGreaterThanOrEqual(90);
    expect(store().showLevelUpModal).toBe(true);

    // The result mounts below the level-up, and already keeps the streak for the next screen.
    const line = await renderHook(() => useResultDayLine());
    const progress = await renderHook(() => useFirstLessonResultProgress());
    await act(async () => store().dismissLevelUp());
    expect(line.result.current).toBeUndefined();
    expect(progress.result.current).toBeUndefined();

    const action = jest.fn();
    leaveThroughStreakMoment(action);
    expect(action).not.toHaveBeenCalled();
    expect(store().activeStreakMoment).toMatchObject({ kind: "first", currentStreak: 1 });
    finishStreakMoment();
    expect(action).toHaveBeenCalledTimes(1);
    expect(claimPostSessionOffer()).toBeNull();
  });

  test("the streak never opens while the level-up is open, and waits behind it", async () => {
    await playFirstScriptLesson();
    const action = jest.fn();
    leaveThroughStreakMoment(action);
    expect(action).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();

    await renderHook(() => usePostSessionOfferGate());
    expect(isOpen()).toBe(false);
    await act(async () => store().dismissLevelUp());
    expect(store().activeStreakMoment).toMatchObject({ kind: "first" });
  });

  test.each([
    ["a second day", [1]],
    ["a return after a break", [9, 8]],
    ["a milestone", [6, 5, 4, 3, 2, 1]],
  ])("on %s the same lesson ends with the level-up alone", async (_label, daysAgo) => {
    seedDays(...daysAgo);
    await playFirstScriptLesson();
    expect(store().showLevelUpModal).toBe(true);
    const line = await renderHook(() => useResultDayLine());
    expect(line.result.current).toBeDefined();
    await act(async () => store().dismissLevelUp());
    expect(isStreakMomentNext()).toBe(false);
    expect(leave()).toBe(false);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();
  });

  test("on the very first day the streak goes first and the offers wait for a session", async () => {
    await finishScriptLesson();
    store().dismissLevelUp();
    endSession(true);
    expect(isPostSessionOfferDue()).toBe(true);
    expect(isStreakMomentNext()).toBe(true);
    const line = await renderHook(() => useFirstLessonResultProgress());
    expect(line.result.current).toBeUndefined();

    leaveThroughStreakMoment(() => undefined);
    expect(store().activeStreakMoment).toMatchObject({ kind: "first", currentStreak: 1 });
    finishStreakMoment();
    expect(claimPostSessionOffer()).toBeNull();

    await finishScriptLesson(1);
    store().dismissLevelUp();
    endSession(true);
    expect(leave()).toBe(false);
    expect(claimPostSessionOffer()).not.toBeNull();
  });

  test("from day 2 the offer goes first, and never two screens in a row", async () => {
    seedDays(1);
    await finishScriptLesson();
    store().dismissLevelUp();
    endSession(true);
    expect(isStreakMomentNext()).toBe(false);
    const action = jest.fn();
    expect(leave(action)).toBe(false);
    expect(action).toHaveBeenCalledTimes(1);

    await renderHook(() => usePostSessionOfferGate());
    expect(mockPush).toHaveBeenCalledTimes(1);
    await renderHook(() => usePostSessionOfferGate());
    expect(isOpen()).toBe(false);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();
  });

  test("looking at the offers agrees with claiming them, and stores nothing", async () => {
    seedDays(1);
    expect(isPostSessionOfferDue()).toBe(false);
    for (let index = 0; index < 2; index += 1) {
      await finishScriptLesson(index);
      store().dismissLevelUp();
      while (isPostSessionOfferDue()) {
        expect(isPostSessionOfferDue()).toBe(true);
        expect(claimPostSessionOffer()).not.toBeNull();
      }
      expect(claimPostSessionOffer()).toBeNull();
    }
    expect(store().saveOffer.shownCount).toBe(1);
  });
});

describe("the tabs as a safety net", () => {
  test("open a streak screen that slipped past the result, without a route", async () => {
    seedDays(1);
    await practise();
    await renderHook(() => usePostSessionOfferGate());
    expect(isOpen()).toBe(true);
    expect(mockPush).not.toHaveBeenCalled();
    finishStreakMoment();
    expect(isOpen()).toBe(false);
  });

  test("wait while a level-up is open and stay quiet on a normal visit", async () => {
    seedDays(1);
    await renderHook(() => usePostSessionOfferGate());
    expect(isOpen()).toBe(false);
    await practise();
    useAppStore.setState({ showLevelUpModal: true });
    await renderHook(() => usePostSessionOfferGate());
    expect(isOpen()).toBe(false);
    await act(async () => useAppStore.setState({ showLevelUpModal: false }));
    expect(isOpen()).toBe(true);
  });
});

describe("when it has to stay away", () => {
  test("right after a store review, without spending the day", async () => {
    seedDays(1);
    await practise();
    storeReviewRepository.recordPromptShown(NOON.getTime() - 60_000);
    expect(isStreakMomentNext()).toBe(false);
    expect(leave()).toBe(false);
    // A refusal lapses, so the screen never appears later out of nowhere.
    at(new Date(2027, 0, 20, 12, 30));
    await renderHook(() => usePostSessionOfferGate());
    expect(isOpen()).toBe(false);
    await practise();
    expect(leave()).toBe(true);
  });

  test("restored or erased progress drops what was waiting", async () => {
    seedDays(1);
    await practise();
    progressBackupRepository.resetAllUserProgress();
    hydrateStoreFromReplacedProgress();
    expect(store().streakMoment.armed).toBe(false);
    expect(leave()).toBe(false);
  });

  test.each([
    ["reading the day", () => jest.spyOn(streakMomentRepository, "getLastShownIso")],
    ["storing the day", () => jest.spyOn(streakMomentRepository, "markShown")],
    ["reading the streak", () => jest.spyOn(trackerRepository, "getStatsSnapshot")],
  ])("when %s fails, and the learner still gets on", async (_name, spyOn) => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    seedDays(1);
    await practise();
    (spyOn() as unknown as jest.SpyInstance).mockImplementation(() => {
      throw new Error("database is locked");
    });
    const action = jest.fn();
    leaveThroughStreakMoment(action);
    expect(isOpen()).toBe(false);
    expect(action).toHaveBeenCalledTimes(1);
  });
});

test("the snapshot counts the correct answers of today only", async () => {
  seedDays(1);
  await answer(false);
  expect(trackerRepository.getStatsSnapshot("2027-01-20").todayReviews).toBe(0);
  await answer(true);
  await answer(true, true);
  expect(trackerRepository.getStatsSnapshot("2027-01-20").todayReviews).toBe(2);
});
