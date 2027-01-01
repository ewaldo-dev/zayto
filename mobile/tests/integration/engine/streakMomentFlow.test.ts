import { act, renderHook } from "@testing-library/react-native";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { dailyActivity } from "../../../src/db/schema";
import { toLocalIsoDate } from "../../../src/core/utils/localDate";
import {
  chapterStoryRepository,
  examLevelOfferRepository,
  progressBackupRepository,
  reminderRepository,
  storeReviewRepository,
  streakMomentRepository,
  trackerRepository,
} from "../../../src/core/db/repositories";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { endSession, leaveSession, signalSessionEnd } from "../../../src/engine/sessionFeedback";
import {
  recordExerciseAttempt,
  recordLessonCompletion,
  recordStoryCompletionRewards,
} from "../../../src/engine/tracker";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { hydrateStoreFromReplacedProgress } from "../../../src/features/backup/engine/hydrateStoreFlags";
import { isBackupNoticeOnHold } from "../../../src/features/backup/model/saveOfferPolicy";
import { claimPostSessionOffer } from "../../../src/features/post-session/engine/postSessionOfferEngine";
import { usePostSessionOfferGate } from "../../../src/features/post-session/hooks/usePostSessionOfferGate";
import {
  arriveFromSession,
  closeLevelUp,
  closeStreakMoment,
} from "../../../src/features/streak-moment/engine/streakMomentEngine";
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
const levelUp = { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 };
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

/** One finished practice round without offers. True when the streak screen opened; closes it. */
async function practise(isCorrect = true): Promise<boolean> {
  await answer(isCorrect);
  endSession(isCorrect);
  return closeOpened();
}

/** True when the streak screen is open. Closes it again. */
function closeOpened(): boolean {
  const wasOpen = isOpen();
  closeStreakMoment();
  return wasOpen;
}

type Completion = Parameters<typeof completeScriptLessonSession>[0];
const finishScriptLesson = (index = 0, overrides: Partial<Completion> = {}) =>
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
    ...overrides,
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
    saveOfferPostponedAtMs: null,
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
  closeStreakMoment();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

afterAll(() => new Promise((resolve) => setTimeout(resolve, 100)));

describe("once a day", () => {
  test("the first session shows it, the second does not, the next day does", async () => {
    seedDays(2, 1);
    expect(await practise()).toBe(true);
    expect(await practise()).toBe(false);
    at(new Date(2027, 0, 21, 8, 0));
    expect(await practise()).toBe(true);
  });

  test("carries the streak of this moment, also in a store that is behind", async () => {
    seedDays(3, 2, 1);
    await answer(true);
    useAppStore.setState({ currentStreak: 0, practicedToday: false });
    endSession(true);
    expect(store().activeStreakMoment).toMatchObject({
      kind: "daily",
      currentStreak: 4,
      todayIso: "2027-01-20",
      isEarned: true,
    });
  });

  test("closing the app on the streak screen does not bring it back", async () => {
    seedDays(1);
    await answer(true);
    endSession(true);
    expect(isOpen()).toBe(true);
    expect(streakMomentRepository.getLastShownIso()).toBe("2027-01-20");
    restartApp();
    expect(await practise()).toBe(false);
  });

  test("a return after a break is no first day", async () => {
    seedDays(9, 8);
    await answer(true);
    endSession(true);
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
    expect(isOpen()).toBe(false);
    expect(await practise()).toBe(true);
  });

  test("only correct retries count, without XP and without a laugh", async () => {
    seedDays(1);
    await answer(false);
    await answer(true, true);
    endSession(false);
    expect(store().todayXp).toBe(0);
    expect(store().activeStreakMoment).toMatchObject({ isEarned: false, currentStreak: 2 });
  });

  test("a session with only speaking counts", async () => {
    seedDays(1);
    const { isEarned } = await finishScriptLesson(0, {
      isSpeakingCatchUpMode: true,
      finalCorrect: 0,
      finalSpeakBonusXp: 5,
      finalSpokenCount: 1,
    });
    endSession(isEarned);
    expect(isOpen()).toBe(true);
  });

  test("the practice after a failed exam counts as any other", async () => {
    seedDays(1);
    await finishScriptLesson(0, { isRemediationMode: true });
    closeLevelUp();
    endSession(true);
    expect(isOpen()).toBe(true);
  });

  test("reading a finished chapter story again counts", async () => {
    chapterStoryRepository.recordStoryCompletionWithXp("s1", 100, 25, dayBefore(1));
    chapterStoryRepository.recordStoryCompletionWithXp("s1", 100, 25);
    recordStoryCompletionRewards();
    endSession(true);
    expect(store().todayXp).toBe(0);
    expect(isOpen()).toBe(true);
  });

  test.each([true, false])(
    "an exam (passed: %s) leaves it to the next practice",
    async (passed) => {
      seedDays(1);
      await answer(true);
      if (passed) endSession(true, "exam");
      else signalSessionEnd(false);
      expect(isOpen()).toBe(false);
      expect(await practise()).toBe(true);
    }
  );

  test("an exam with a level-up shows the level-up alone", async () => {
    seedDays(1);
    await answer(true);
    useAppStore.setState({ pendingLevelUp: levelUp });
    endSession(true, "exam");
    closeLevelUp();
    expect(isOpen()).toBe(false);
    expect(await practise()).toBe(true);
  });
});

describe("the clock", () => {
  test("a level-up that is closed after midnight shows no streak of yesterday", async () => {
    seedDays(1);
    at(new Date(2027, 0, 20, 23, 58));
    await answer(true);
    useAppStore.setState({ pendingLevelUp: levelUp });
    endSession(true);
    at(new Date(2027, 0, 21, 0, 3));
    closeLevelUp();
    expect(isOpen()).toBe(false);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();
    expect(await practise()).toBe(true);
  });

  test("a session that runs past midnight belongs to the new day", async () => {
    seedDays(1);
    at(new Date(2027, 0, 20, 23, 50));
    expect(await practise()).toBe(true);
    at(new Date(2027, 0, 20, 23, 58));
    await answer(true);
    at(new Date(2027, 0, 21, 0, 3));
    await answer(true);
    endSession(true);
    expect(isOpen()).toBe(true);
    expect(streakMomentRepository.getLastShownIso()).toBe("2027-01-21");
  });

  test("a trip west that starts the day over does not show it twice", async () => {
    seedDays(1);
    at(new Date(2027, 0, 21, 1, 0));
    expect(await practise()).toBe(true);
    at(new Date(2027, 0, 20, 19, 0));
    expect(await practise()).toBe(false);
  });

  test("a clock that was months ahead does not silence it after the repair", async () => {
    seedDays(1);
    at(new Date(2027, 5, 1, 12, 0));
    expect(await practise()).toBe(true);
    at(NOON);
    expect(await practise()).toBe(true);
    expect(streakMomentRepository.getLastShownIso()).toBe("2027-01-20");
  });
});

describe("level-up, streak, result, offer", () => {
  test("the first lesson brings all four, and the reminder is its only offer", async () => {
    await playFirstScriptLesson();
    expect(store().totalXp).toBeGreaterThanOrEqual(90);
    expect(store().showLevelUpModal).toBe(true);
    expect(isOpen()).toBe(false);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();

    closeLevelUp();
    expect(store().showLevelUpModal).toBe(false);
    expect(store().activeStreakMoment).toMatchObject({ kind: "first", currentStreak: 1 });
    expect(claimPostSessionOffer()).toBeNull();

    closeStreakMoment();
    expect(claimPostSessionOffer()).toBe("reminder");
    expect(claimPostSessionOffer()).toBeNull();
  });

  test("the exam level comes after the next passed session, then the save offer", async () => {
    await playFirstScriptLesson();
    closeLevelUp();
    closeStreakMoment();
    claimPostSessionOffer();

    const offers = [];
    for (const day of [21, 22, 23]) {
      at(new Date(2027, 0, day, 12, 0));
      await recordLessonCompletion(15);
      endSession(true);
      closeLevelUp();
      expect(closeOpened()).toBe(true);
      offers.push(claimPostSessionOffer(), claimPostSessionOffer());
    }
    expect(offers).toEqual(["exam_level", null, "save", null, null, null]);
  });

  /** Closes whatever covers the result and returns what the learner is then offered. */
  const nextOffer = () => {
    closeLevelUp();
    closeStreakMoment();
    return claimPostSessionOffer();
  };

  /** One passed session on each later day. */
  async function offersOfLaterDays() {
    const offers = [];
    for (const day of [21, 22, 23]) {
      at(new Date(2027, 0, day, 12, 0));
      await recordLessonCompletion(15);
      endSession(true);
      offers.push(nextOffer());
    }
    return offers;
  }

  test("day one: a second passed session brings no exam level or save offer", async () => {
    await finishScriptLesson(0, { finalCorrect: 2 });
    endSession(false);
    nextOffer();
    await playFirstScriptLesson();
    expect(nextOffer()).toBe("reminder");
    await finishScriptLesson(1);
    endSession(true);
    expect(nextOffer()).toBeNull();
    expect(examLevelOfferRepository.isWaiting()).toBe(true);
    expect(store().saveOffer.shownCount).toBe(0);
    expect(await offersOfLaterDays()).toEqual(["exam_level", "save", null]);
  });

  /** What Start decides about its backup notice. */
  const isNoticeOnHold = () => {
    const { saveOffer, saveOfferArmed, reminder, saveOfferPostponedAtMs } = store();
    return isBackupNoticeOnHold({
      state: saveOffer,
      isArmed: saveOfferArmed,
      lastReminderOfferAtMs: reminder.lastOfferedAtMs,
      postponedAtMs: saveOfferPostponedAtMs,
    });
  };

  test("the backup notice on Start waits until the save offer came", async () => {
    await playFirstScriptLesson();
    expect(nextOffer()).toBe("reminder");
    for (const [day, offer] of [[22, "exam_level"] as const, [24, "save"] as const]) {
      at(new Date(2027, 0, day, 12, 0));
      expect(isNoticeOnHold()).toBe(false);
      await recordLessonCompletion(15);
      endSession(true);
      expect(isNoticeOnHold()).toBe(true);
      expect(nextOffer()).toBe(offer);
      expect(isNoticeOnHold()).toBe(true);
    }
    expect(store().saveOfferPostponedAtMs).toBeNull();
  });

  test("day one with blocked reminders: no offer, and no backup notice either", async () => {
    useAppStore.setState({ reminderDelivery: "blocked" });
    await playFirstScriptLesson();
    expect(nextOffer()).toBeNull();
    expect(store().saveOfferPostponedAtMs).toBe(NOON.getTime());
    expect(isNoticeOnHold()).toBe(true);
    // Looking again with nothing waiting leaves the time alone.
    at(new Date(2027, 0, 20, 13, 0));
    expect(nextOffer()).toBeNull();
    expect(store().saveOfferPostponedAtMs).toBe(NOON.getTime());
  });

  test("day one: leaving halfway and then passing a lesson", async () => {
    await answer(true);
    await leaveSession(
      { firstTryCorrect: 1, firstTryTotal: 1, spokenCount: 0, hasRightAnswer: true },
      jest.fn()
    );
    arriveFromSession();
    expect(nextOffer()).toBe("reminder");
    await playFirstScriptLesson();
    expect(nextOffer()).toBeNull();
    expect(await offersOfLaterDays()).toEqual(["exam_level", "save", null]);
  });

  test.each([[[]], [[1]]])("restored progress with days %j gets its save offer", (daysAgo) => {
    seedDays(...daysAgo);
    store().setSaveOfferArmed(true);
    expect(claimPostSessionOffer()).toBe("save");
  });

  test.each([
    ["a second day", [1], "daily"],
    ["a return after a break", [9, 8], "return"],
    ["a milestone", [6, 5, 4, 3, 2, 1], "milestone"],
  ])("on %s the streak follows the level-up too", async (_label, daysAgo, kind) => {
    seedDays(...daysAgo);
    await playFirstScriptLesson();
    expect(isOpen()).toBe(false);
    closeLevelUp();
    expect(store().activeStreakMoment).toMatchObject({ kind });
  });

  test("closing the app on the level-up leaves it for the next session of that day", async () => {
    seedDays(1);
    await playFirstScriptLesson();
    restartApp();
    useAppStore.setState({ pendingLevelUp: null, showLevelUpModal: false });
    expect(streakMomentRepository.getLastShownIso()).toBeNull();
    expect(await practise()).toBe(true);
  });

  test("a level-up in the middle of a lesson is not followed by the streak", async () => {
    seedDays(1);
    await answer(true);
    useAppStore.setState({ pendingLevelUp: levelUp, showLevelUpModal: true });
    closeLevelUp();
    expect(isOpen()).toBe(false);
  });

  test("a day without the screen keeps every offer", async () => {
    seedDays(1);
    await practise();
    await finishScriptLesson();
    closeLevelUp();
    endSession(true);
    expect(isOpen()).toBe(false);
    expect(claimPostSessionOffer()).toBe("exam_level");
  });
});

describe("the tabs", () => {
  test("open no offer below the streak screen, and do so once it closes", async () => {
    seedDays(1);
    await finishScriptLesson();
    closeLevelUp();
    endSession(true);
    expect(isOpen()).toBe(true);
    await renderHook(() => usePostSessionOfferGate());
    expect(mockPush).not.toHaveBeenCalled();
    await act(async () => closeStreakMoment());
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});

describe("when it has to stay away", () => {
  test("right after a store review, without spending the day", async () => {
    seedDays(1);
    storeReviewRepository.recordPromptShown(NOON.getTime() - 60_000);
    expect(await practise()).toBe(false);
    at(new Date(2027, 0, 20, 12, 30));
    // A refusal lapses, so the screen never appears later out of nowhere.
    closeLevelUp();
    expect(isOpen()).toBe(false);
    expect(await practise()).toBe(true);
  });

  test("restored or erased progress drops what was waiting", async () => {
    seedDays(1);
    await playFirstScriptLesson();
    progressBackupRepository.resetAllUserProgress();
    store().setSaveOfferPostponedAtMs(NOON.getTime());
    hydrateStoreFromReplacedProgress();
    expect(store().saveOfferPostponedAtMs).toBeNull();
    closeLevelUp();
    expect(isOpen()).toBe(false);
  });

  test.each([
    ["reading the day", () => jest.spyOn(streakMomentRepository, "getLastShownIso")],
    ["storing the day", () => jest.spyOn(streakMomentRepository, "markShown")],
    ["reading the streak", () => jest.spyOn(trackerRepository, "getStatsSnapshot")],
  ])("when %s fails, and the learner still gets the result", async (_name, spyOn) => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    seedDays(1);
    await answer(true);
    (spyOn() as unknown as jest.SpyInstance).mockImplementation(() => {
      throw new Error("database is locked");
    });
    endSession(true);
    expect(isOpen()).toBe(false);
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
