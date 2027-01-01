import { eq } from "drizzle-orm";
import { AppState } from "react-native";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { appMeta, dailyActivity, speakingProgress, srsReviewLogs } from "../../../src/db/schema";
import { BACKUP_META_ALLOWLIST_KEYS } from "../../../src/core/backup/progressBackupModel";
import {
  progressBackupRepository,
  REMINDER_META_KEY,
  reminderRepository,
  speakingProgressRepository,
  storeReviewRepository,
  trackerRepository,
} from "../../../src/core/db/repositories";
import { toLocalIsoDate } from "../../../src/core/utils/localDate";
import { USER_META_KEYS_TO_CLEAR } from "../../../src/dev/DevSeedRepository";
import {
  recordDialogueAttempt,
  recordExerciseAttemptsBatch,
  recordLessonCompletion,
  syncUserStatsFromDb,
} from "../../../src/engine/tracker";
import { claimPostSessionOffer } from "../../../src/features/post-session/engine/postSessionOfferEngine";
import {
  saveReminderPreset,
  startReminderSync,
  syncReminders,
} from "../../../src/features/reminders/engine/reminderSync";
import type { PlannedReminder } from "../../../src/features/reminders/model/reminderPlanModel";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
const mockResetTimeZone = jest.fn();
jest.mock("../../../src/core/utils/localTimeZone", () => ({
  resetLocalTimeZoneCache: () => mockResetTimeZone(),
}));
let mockDelivery = "allowed";
const mockDismiss = jest.fn(async () => {});
let mockSchedule: readonly PlannedReminder[] = [];
const mockReplace = jest.fn(async (plan: readonly PlannedReminder[]) => {
  mockSchedule = plan;
});
jest.mock("../../../src/features/reminders/engine/reminderService", () => ({
  readReminderDelivery: async () => mockDelivery,
  replaceScheduledReminders: (plan: readonly PlannedReminder[]) => mockReplace(plan),
  dismissDeliveredReminders: () => mockDismiss(),
}));

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 29, 10, 0).getTime();
type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
let db: TestDb;

const arm = () => useAppStore.getState().setPostSessionOffersArmed(true);
const addActiveDays = (...days: string[]) => {
  for (const dateIso of days) db.insert(dailyActivity).values({ dateIso, xpEarned: 5 }).run();
};

beforeEach(async () => {
  ({ db } = await createTestDrizzleDb());
  (getDb as unknown as jest.Mock).mockReturnValue(db);
  mockDelivery = "allowed";
  mockSchedule = [];
  mockReplace.mockClear();
  mockDismiss.mockClear();
  useAppStore.getState().applyUserPreferences({ dailyGoal: "calm" });
  useAppStore.setState({
    reminder: reminderRepository.getState(),
    saveOffer: { shownCount: 0, lastShownAtMs: null },
    saveOfferArmed: false,
    reminderOfferArmed: false,
    linkedProgressFile: null,
    lastManualExportAtMs: null,
    pendingLevelUp: null,
    showLevelUpModal: false,
    scriptSpeakingMode: "all",
    reviewSilentMode: false,
  });
});

describe("offers after a session", () => {
  test("offers reminders first and the save step after the next session", () => {
    addActiveDays("2026-12-27", "2026-12-28");
    arm();
    expect(claimPostSessionOffer(NOW)).toBe("reminder");
    expect(claimPostSessionOffer(NOW)).toBeNull();
    arm();
    expect(claimPostSessionOffer(NOW)).toBe("save");
  });

  test("a review request from a clock that ran ahead does not hold the offer back", () => {
    jest
      .spyOn(storeReviewRepository, "getState")
      .mockReturnValueOnce({ lastPromptedAtMs: NOW + DAY_MS } as never);
    arm();
    expect(claimPostSessionOffer(NOW)).toBe("reminder");
  });

  test("counts the offer as it opens, so closing the app equals Later", () => {
    arm();
    claimPostSessionOffer(NOW);
    expect(reminderRepository.getState()).toEqual({
      preset: "off",
      offerCount: 1,
      lastOfferedAtMs: NOW,
      isOfferClosed: false,
    });
  });

  test("restored progress goes straight to the save step", () => {
    useAppStore.getState().setSaveOfferArmed(true);
    expect(claimPostSessionOffer(NOW)).toBe("save");
  });

  test("waits for a level-up and drops both offers after a failed session", async () => {
    arm();
    useAppStore.setState({ showLevelUpModal: true });
    expect(claimPostSessionOffer(NOW)).toBeNull();
    useAppStore.setState({ showLevelUpModal: false });
    await recordLessonCompletion(0, false);
    expect(claimPostSessionOffer(NOW)).toBeNull();
  });

  describe("second offer", () => {
    const offerAgain = (nowMs: number) => {
      useAppStore.getState().setReminderOfferArmed(true);
      return claimPostSessionOffer(nowMs);
    };

    beforeEach(() => reminderRepository.recordOffered(NOW));

    test("ignores active days up to and including the day of the first offer", () => {
      addActiveDays("2026-12-27", "2026-12-28", "2026-12-29");
      expect(trackerRepository.countActiveLearningDaysAfter(new Date(NOW))).toBe(0);
      expect(offerAgain(NOW + 8 * DAY_MS)).toBeNull();
    });

    test("needs three days, not two", () => {
      addActiveDays("2026-12-30", "2027-01-02");
      expect(offerAgain(NOW + 8 * DAY_MS)).toBeNull();
      addActiveDays("2027-01-05");
      expect(offerAgain(NOW + 8 * DAY_MS)).toBe("reminder");
    });

    test("needs a full week and never comes a third time", () => {
      addActiveDays("2026-12-30", "2026-12-31", "2027-01-01");
      expect(offerAgain(NOW + 7 * DAY_MS - 1)).toBeNull();
      expect(offerAgain(NOW + 7 * DAY_MS)).toBe("reminder");
      addActiveDays("2027-01-10", "2027-01-11", "2027-01-12");
      expect(offerAgain(NOW + 60 * DAY_MS)).toBeNull();
    });

    test("stays away after a choice or a refused OS prompt", () => {
      addActiveDays("2026-12-30", "2026-12-31", "2027-01-01");
      reminderRepository.closeOffer();
      expect(offerAgain(NOW + 8 * DAY_MS)).toBeNull();
    });
  });
});

describe("time zone", () => {
  afterEach(() => jest.useRealTimers());

  // The reset itself moves the clock, so a plan or day read before it would be the old one.
  const travelOnReset = () => {
    jest.useFakeTimers({ now: new Date(2027, 2, 24, 19, 0), doNotFake: ["nextTick"] });
    mockResetTimeZone.mockImplementationOnce(() => jest.setSystemTime(new Date(2027, 2, 25, 3, 0)));
  };

  test("plans from the day after the refresh", async () => {
    reminderRepository.savePreset("evening");
    addActiveDays("2027-03-24");
    travelOnReset();
    await syncReminders();
    expect(mockSchedule[0].date).toEqual(new Date(2027, 2, 25, 20, 30));
  });

  test("reads the XP of the day after the refresh", () => {
    addActiveDays("2027-03-24");
    travelOnReset();
    expect(syncUserStatsFromDb()).toMatchObject({ todayXp: 0, totalXp: 5 });
  });
});

describe("reminder schedule", () => {
  test("keeps the choice while the OS blocks it and returns with the permission", async () => {
    reminderRepository.savePreset("evening");
    mockDelivery = "blocked";
    await syncReminders();
    expect(mockSchedule).toEqual([]);
    expect(useAppStore.getState().reminderDelivery).toBe("blocked");
    expect(reminderRepository.getState().preset).toBe("evening");
    mockDelivery = "allowed";
    await syncReminders();
    expect(mockSchedule.length).toBeGreaterThan(12);
  });

  test("shares a waiting run and survives a failing one", async () => {
    jest.spyOn(console, "warn").mockImplementationOnce(() => {});
    mockReplace.mockRejectedValueOnce(new Error("native"));
    await Promise.all([syncReminders(), syncReminders(), syncReminders()]);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    await syncReminders();
    expect(mockReplace).toHaveBeenCalledTimes(2);
  });

  test("follows sessions, choices, speaking mode, and return to the app until stopped", async () => {
    let onAppState: ((state: string) => void) | undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      onAppState = handler as (state: string) => void;
      return { remove: jest.fn() };
    });
    const runs = async (action: () => unknown) => {
      mockReplace.mockClear();
      await action();
      await new Promise((resolve) => setImmediate(resolve));
      return mockReplace.mock.calls.length;
    };
    let stop = () => {};
    expect(await runs(() => (stop = startReminderSync()))).toBe(1);
    expect(await runs(() => saveReminderPreset("evening"))).toBe(1);
    expect(await runs(() => recordLessonCompletion(30))).toBe(1);
    const today = new Date().toDateString();
    expect(mockSchedule.some(({ date }) => date.toDateString() === today)).toBe(false);
    expect(await runs(() => useAppStore.setState({ scriptSpeakingMode: "silent" }))).toBe(1);
    expect(await runs(() => onAppState?.("active"))).toBe(1);
    expect(await runs(() => onAppState?.("inactive"))).toBe(0);
    expect(await runs(() => onAppState?.("background"))).toBe(1);
    stop();
    expect(await runs(() => saveReminderPreset("off"))).toBe(0);
  });

  test("plans again when the daily goal changes, and reads XP of the local day only", async () => {
    const today = new Date();
    const plansToday = () =>
      mockSchedule.some(({ date }) => date.toDateString() === today.toDateString());
    db.insert(dailyActivity)
      .values({ dateIso: toLocalIsoDate(today), xpEarned: 40 })
      .run();
    expect(reminderRepository.getXpOn(today)).toBe(40);
    expect(reminderRepository.getXpOn(new Date(today.getTime() + DAY_MS))).toBe(0);

    const stop = startReminderSync();
    saveReminderPreset("evening");
    await syncReminders();
    expect(plansToday()).toBe(false);
    useAppStore.getState().applyUserPreferences({ dailyGoal: "regular" });
    await new Promise((resolve) => setImmediate(resolve));
    expect(mockSchedule[0]?.title).toBe("Nog 20 XP tot je dagdoel.");
    expect(plansToday()).toBe(true);
    stop();
  });

  test("clears delivered reminders at start and on return, also after a failure", async () => {
    let onAppState: ((state: string) => void) | undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      onAppState = handler as (state: string) => void;
      return { remove: jest.fn() };
    });
    const settle = () => new Promise((resolve) => setImmediate(resolve));
    jest.spyOn(console, "warn").mockImplementationOnce(() => {});
    mockDismiss.mockRejectedValueOnce(new Error("native"));
    const stop = startReminderSync();
    await settle();
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    onAppState?.("background");
    await settle();
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    onAppState?.("active");
    await settle();
    expect(mockDismiss).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe("one reminder a day after another choice", () => {
  const at = (hour: number, minute = 0) => jest.setSystemTime(new Date(2026, 11, 29, hour, minute));
  const firstDay = async () => {
    await syncReminders();
    return mockSchedule[0]?.date.getDate();
  };

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    at(10);
  });
  afterEach(() => jest.useRealTimers());

  test("keeps the evening quiet when the afternoon time has passed", async () => {
    saveReminderPreset("afternoon");
    at(18);
    saveReminderPreset("evening");
    expect(await firstDay()).toBe(30);
    saveReminderPreset("off");
    saveReminderPreset("evening");
    expect(await firstDay()).toBe(30);
  });

  test("still reminds tonight after a quick correction", async () => {
    at(17);
    saveReminderPreset("afternoon");
    at(17, 1);
    saveReminderPreset("evening");
    expect(await firstDay()).toBe(29);
  });

  test("choosing the same time again changes nothing", () => {
    saveReminderPreset("afternoon");
    const before = reminderRepository.getState();
    at(18);
    saveReminderPreset("afternoon");
    expect(reminderRepository.getState()).toEqual(before);
  });

  test("a choice from before this rule counts as an old choice", async () => {
    reminderRepository.savePreset("afternoon");
    at(18);
    saveReminderPreset("evening");
    expect(await firstDay()).toBe(30);
  });
});

describe("practice without XP keeps the reminder", () => {
  const wrongAnswer = {
    itemId: "word_x",
    skillPillar: "listening" as const,
    isCorrect: false,
    responseTimeMs: 900,
  };

  test.each([
    ["a failed exam", () => recordExerciseAttemptsBatch([wrongAnswer]), srsReviewLogs],
    [
      "an exam with only dialogue answers",
      () => recordDialogueAttempt(false, { sentenceId: "sentence_x", xpReward: 0 }),
      srsReviewLogs,
    ],
    [
      "speaking from the dictionary",
      () => speakingProgressRepository.recordOutcome("word_x", "word", "needs_practice"),
      speakingProgress,
    ],
  ])("%s", async (_label, practice, table) => {
    saveReminderPreset("evening");
    await practice();
    expect(db.select().from(table).all()).toHaveLength(1);
    await syncReminders();
    expect(mockSchedule[0]?.date.toDateString()).toBe(new Date().toDateString());
  });
});

describe("reminder storage", () => {
  const readRow = () => db.select().from(appMeta).where(eq(appMeta.key, REMINDER_META_KEY)).get();

  test("is cleared by the learner reset and the dev seed list, and never backed up", () => {
    reminderRepository.savePreset("sunday");
    expect(readRow()).toBeDefined();
    progressBackupRepository.resetAllUserProgress();
    expect(readRow()).toBeUndefined();
    expect(USER_META_KEYS_TO_CLEAR).toContain(REMINDER_META_KEY);
    expect(BACKUP_META_ALLOWLIST_KEYS).not.toContain(REMINDER_META_KEY);
  });

  test("falls back to off for damaged data", () => {
    for (const value of ["{", "null", '{"preset":"night","offerCount":"x"}']) {
      db.insert(appMeta)
        .values({ key: REMINDER_META_KEY, value })
        .onConflictDoUpdate({ target: appMeta.key, set: { value } })
        .run();
      expect(reminderRepository.getState()).toMatchObject({ preset: "off", offerCount: 0 });
    }
    const value = '{"preset":"evening","presetSinceMs":"x","quietDateIso":"today"}';
    db.update(appMeta).set({ value }).where(eq(appMeta.key, REMINDER_META_KEY)).run();
    expect(reminderRepository.getState()).not.toHaveProperty("presetSinceMs");
    expect(reminderRepository.getState()).not.toHaveProperty("quietDateIso");
  });
});
