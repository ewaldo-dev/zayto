import { act, renderHook } from "@testing-library/react-native";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { dailyActivity } from "../../../src/db/schema";
import { toLocalIsoDate } from "../../../src/core/utils/localDate";
import {
  examLevelOfferRepository,
  reminderRepository,
  streakMomentRepository,
} from "../../../src/core/db/repositories";
import { suraytAudio } from "../../../src/engine/audio";
import { playCue } from "../../../src/engine/feedbackSounds";
import {
  endSession,
  leaveSession,
  type SessionSoFar,
  signalSessionEnd,
} from "../../../src/engine/sessionFeedback";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../src/engine/tracker";
import { usePostSessionOfferGate } from "../../../src/features/post-session/hooks/usePostSessionOfferGate";
import {
  closeLevelUp,
  closeStreakMoment,
} from "../../../src/features/streak-moment/engine/streakMomentEngine";
import { useArriveFromSession } from "../../../src/features/streak-moment/hooks/useArriveFromSession";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: jest.fn(),
}));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
const mockPush = jest.fn();
const mockRouter = { push: mockPush };
let mockPathname = "/lesson/a";
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  usePathname: () => mockPathname,
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));

const NOON = new Date(2027, 0, 20, 12, 0);
const TODAY = "2027-01-20";
type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
let db: TestDb;

const store = () => useAppStore.getState();
const moment = () => store().activeStreakMoment;
const offers = () => mockPush.mock.calls.map(([href]) => href.pathname);
const levelUp = { fromLevel: 1, toLevel: 2, tier: LEVEL_TIERS[0], totalXp: 100 };

function seedDays(...daysAgo: number[]) {
  for (const days of daysAgo) {
    const dateIso = toLocalIsoDate(new Date(2027, 0, 20 - days));
    db.insert(dailyActivity)
      .values({ dateIso, studySeconds: 60, reviewsCompleted: 5, xpEarned: 1 })
      .run();
  }
}

const answer = (isCorrect: boolean) =>
  recordExerciseAttempt({
    itemId: "w1",
    skillPillar: "vocabulary",
    isCorrect,
    responseTimeMs: 1000,
  });

const soFar = (correct: number, total: number, more: Partial<SessionSoFar> = {}) => ({
  firstTryCorrect: correct,
  firstTryTotal: total,
  spokenCount: 0,
  hasRightAnswer: correct > 0,
  ...more,
});

/** The root host, with the tabs below it once the learner is there. */
async function openApp() {
  const host = await renderHook(() => useArriveFromSession());
  const tabs = { view: null as null | { unmount: () => unknown } };
  const goTo = async (pathname: string) => {
    mockPathname = pathname;
    await act(async () => host.rerender(undefined));
    if (pathname === "/") tabs.view = await renderHook(() => usePostSessionOfferGate());
    else {
      await act(async () => void tabs.view?.unmount());
      tabs.view = null;
    }
  };
  const pass = (ms = 500) => act(async () => void jest.advanceTimersByTime(ms));
  /** Leaves the session for Start. */
  const leave = async (session: SessionSoFar, pathname = "/") => {
    await act(async () => void (await leaveSession(session, jest.fn())));
    await goTo(pathname);
  };
  return { goTo, pass, leave };
}

beforeEach(async () => {
  ({ db } = await createTestDrizzleDb());
  jest.mocked(getDb).mockReturnValue(db as never);
  jest.useFakeTimers({
    now: NOON,
    doNotFake: ["hrtime", "nextTick", "performance", "queueMicrotask", "setImmediate"],
  });
  jest.clearAllMocks();
  mockPathname = "/lesson/a";
  useAppStore.setState({
    totalXp: 0,
    todayXp: 0,
    currentStreak: 0,
    practicedToday: false,
    pendingLevelUp: null,
    showLevelUpModal: false,
    sessionEndSeq: 0,
    isLeavingSession: false,
    streakMoment: { armed: false, earned: false },
    activeStreakMoment: null,
    examLevel: "normal",
    examLevelOfferArmed: false,
    reminderOfferArmed: false,
    saveOfferArmed: false,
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
});

describe("leaving halfway on a day that counts", () => {
  test("first day: streak after the exercise is gone, then only the reminder", async () => {
    const app = await openApp();
    await answer(true);
    await act(async () => void (await leaveSession(soFar(1, 1), jest.fn())));
    await app.pass();
    expect(moment()).toBeNull();

    await app.goTo("/");
    expect([moment(), offers()]).toEqual([null, []]);
    await app.pass();
    expect(moment()).toMatchObject({ kind: "first", currentStreak: 1, isEarned: true });
    expect(streakMomentRepository.getLastShownIso()).toBe(TODAY);
    expect(offers()).toEqual([]);

    await act(async () => closeStreakMoment());
    expect(offers()).toEqual(["/reminder-offer"]);
    expect(store().saveOfferArmed).toBe(false);
  });

  test("a waiting level-up comes first and no longer blocks the offers", async () => {
    seedDays(1);
    const app = await openApp();
    await answer(true);
    useAppStore.setState({ pendingLevelUp: levelUp });
    await app.leave(soFar(1, 1));
    await app.pass();
    expect([store().showLevelUpModal, moment()]).toEqual([true, null]);
    await act(async () => closeLevelUp());
    expect(moment()).toMatchObject({ currentStreak: 2 });
    await act(async () => closeStreakMoment());
    expect(offers()).toHaveLength(1);
  });

  test("no session-end sound, no bonus, and no finished round", async () => {
    const app = await openApp();
    await answer(true);
    const before = db.select().from(dailyActivity).all();
    await app.leave(soFar(1, 1));
    await app.pass();
    expect(db.select().from(dailyActivity).all()).toEqual(before);
    expect(playCue).not.toHaveBeenCalled();
    expect(suraytAudio.stop).toHaveBeenCalled();
    expect(store().sessionEndSeq).toBe(0);
  });

  test.each([
    [1, 2, true],
    [1, 3, false],
  ])("%i of %i right: earned is %s", async (correct, total, isEarned) => {
    const app = await openApp();
    await answer(true);
    await app.leave(soFar(correct, total));
    await app.pass();
    expect(moment()?.isEarned).toBe(isEarned);
  });

  test("waits for an answer that is still being saved", async () => {
    const app = await openApp();
    const navigate = jest.fn();
    let save = () => {};
    const isSaved = new Promise<void>((resolve) => (save = resolve));
    const leaving = leaveSession(soFar(1, 1, { waitForAnswers: () => isSaved }), navigate);
    expect(navigate).not.toHaveBeenCalled();
    await answer(true);
    save();
    await act(async () => void (await leaving));
    expect(navigate).toHaveBeenCalledTimes(1);
    await app.goTo("/");
    await app.pass();
    expect(moment()).not.toBeNull();
  });

  test("shown earlier today: only an offer, and one at most after starting again", async () => {
    seedDays(3, 2, 1);
    const app = await openApp();
    await answer(true);
    await recordLessonCompletion(5, false);
    endSession(true);
    await act(async () => closeStreakMoment());
    await answer(true);
    await app.leave(soFar(1, 1));
    await app.pass();
    expect(moment()).toBeNull();
    expect(offers()).toHaveLength(1);
    await app.goTo("/lesson/b");
    await app.goTo("/");
    await app.pass();
    expect(offers()).toHaveLength(1);
  });

  test("the pass mark still waits for a passed session", async () => {
    seedDays(1);
    jest.spyOn(examLevelOfferRepository, "isWaiting").mockReturnValue(true);
    const app = await openApp();
    await answer(true);
    await app.leave(soFar(1, 1));
    await app.pass();
    await act(async () => closeStreakMoment());
    expect(offers()).not.toContain("/exam-level-offer");
  });

  test("a missed-words round back to its lesson result shows no offer there", async () => {
    seedDays(1);
    const app = await openApp();
    await answer(true);
    await app.leave(soFar(1, 1), "/lesson/result");
    await app.pass();
    expect(moment()).not.toBeNull();
    await act(async () => closeStreakMoment());
    expect(offers()).toEqual([]);
  });
});

describe("leaving halfway without a screen", () => {
  test("only wrong answers: nothing", async () => {
    seedDays(1);
    const app = await openApp();
    await answer(false);
    await app.leave(soFar(0, 1));
    await app.pass();
    expect([moment(), offers()]).toEqual([null, []]);
  });

  test("only wrong answers: nothing, also after a right answer in a failed exam that day", async () => {
    seedDays(1);
    const app = await openApp();
    await answer(true);
    signalSessionEnd(false);
    await answer(false);
    await app.leave(soFar(0, 1));
    await app.pass();
    expect([moment(), offers()]).toEqual([null, []]);
    expect(streakMomentRepository.getLastShownIso()).toBeNull();
  });

  test("only wrong answers still bring a waiting level-up", async () => {
    seedDays(1);
    const app = await openApp();
    await answer(true);
    useAppStore.setState({ pendingLevelUp: levelUp });
    await app.leave(soFar(0, 1));
    await app.pass();
    expect(store().showLevelUpModal).toBe(true);
    await act(async () => closeLevelUp());
    expect(moment()).toBeNull();
  });

  test("nothing answered: nothing, also when earlier practice counted", async () => {
    const app = await openApp();
    await answer(true);
    await app.leave(soFar(0, 0));
    await app.pass();
    expect([moment(), offers(), store().isLeavingSession]).toEqual([null, [], false]);
  });

  test("a new session within the transition never gets a screen over it", async () => {
    const app = await openApp();
    await answer(true);
    await app.leave(soFar(1, 1));
    await app.pass(50);
    await app.goTo("/lesson/b");
    await app.pass();
    expect(moment()).toBeNull();
    // A level-up of that lesson may not bring it back either; its own end does.
    await act(async () => closeLevelUp());
    expect(moment()).toBeNull();
    endSession(true);
    expect(moment()).not.toBeNull();
  });
});
