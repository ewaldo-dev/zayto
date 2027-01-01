import { Platform } from "react-native";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { dailyActivity } from "../../../src/db/schema";
import {
  examLevelOfferRepository,
  examRepository,
  progressBackupRepository,
  reminderRepository,
  studyContentRepository,
} from "../../../src/core/db/repositories";
import {
  completeOnboardingWithPreferences,
  updateUserPreferences,
} from "../../../src/core/preferences/userPreferencesActions";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { hydrateStoreFromReplacedProgress } from "../../../src/features/backup/engine/hydrateStoreFlags";
import { isExamLevelOfferDue } from "../../../src/features/post-session/engine/examLevelOfferEngine";
import { claimPostSessionOffer } from "../../../src/features/post-session/engine/postSessionOfferEngine";
import { claimReminderOffer } from "../../../src/features/reminders/engine/reminderOfferEngine";
import { type ReminderDelivery, useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: jest.fn(),
}));

const NOW = new Date(2026, 11, 31, 10, 0).getTime();

const finishLesson = (index = 0, finalCorrect = 10) =>
  completeScriptLessonSession({
    deck: { lesson: SCRIPT_LESSONS[index], steps: [], totalQuizQuestions: 10 } as never,
    finalCorrect,
    finalSpeakBonusXp: 0,
    finalSpokenCount: 0,
    isSpeakingCatchUpMode: false,
    isRemediationMode: false,
    isWeakMode: false,
    allScriptItemIds: [],
    pendingSpeakPersist: Promise.resolve(),
  });
const closeLevelUp = () => useAppStore.setState({ pendingLevelUp: null, showLevelUpModal: false });

beforeEach(async () => {
  const { db } = await createTestDrizzleDb();
  (getDb as unknown as jest.Mock).mockReturnValue(db);
  // The first practice day offers only the reminder, so these learners practised before.
  db.insert(dailyActivity)
    .values({ dateIso: "2026-12-01", studySeconds: 60, reviewsCompleted: 5, xpEarned: 1 })
    .run();
  useAppStore.getState().setPostSessionOffersArmed(false);
  useAppStore.setState({
    examLevel: "normal",
    reminder: reminderRepository.getState(),
    reminderDelivery: "askable",
    saveOffer: { shownCount: 0, lastShownAtMs: null },
    linkedProgressFile: null,
    lastManualExportAtMs: null,
    onboardingDraft: null,
  });
  closeLevelUp();
});

// Lets the deferred device copy finish before Jest tears down.
afterAll(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe("the exam level after the first lesson", () => {
  test("is the only offer of its session; the reminder and the save step follow one by one", async () => {
    await finishLesson();
    closeLevelUp();
    expect(claimPostSessionOffer(NOW)).toBe("exam_level");
    expect(examLevelOfferRepository.isWaiting()).toBe(false);
    expect(claimPostSessionOffer(NOW)).toBeNull();
    for (const [index, offer] of [[1, "reminder"] as const, [2, "save"] as const]) {
      await finishLesson(index);
      closeLevelUp();
      expect(claimPostSessionOffer(NOW)).toBe(offer);
      expect(claimPostSessionOffer(NOW)).toBeNull();
    }
  });

  test("waits for a level-up", async () => {
    await finishLesson();
    useAppStore.setState({ showLevelUpModal: true });
    expect(claimPostSessionOffer(NOW)).toBeNull();
    closeLevelUp();
    expect(claimPostSessionOffer(NOW)).toBe("exam_level");
  });

  test("never comes for a learner who already passed a lesson, nor on a repeat", async () => {
    studyContentRepository.recordScriptLessonCompletion(SCRIPT_LESSONS[0].id, 100, true);
    await finishLesson(0);
    expect(isExamLevelOfferDue()).toBe(false);
    await finishLesson(1);
    expect(isExamLevelOfferDue()).toBe(false);
  });

  test("a failed first try comes to nothing, the passed second try does", async () => {
    await finishLesson(0, 2);
    expect(isExamLevelOfferDue()).toBe(false);
    await finishLesson(0);
    expect(isExamLevelOfferDue()).toBe(true);
  });

  test("comes once after the next lesson when the app closed on the first result", async () => {
    await finishLesson(0);
    // A new process knows only what SQLite holds.
    useAppStore.getState().setPostSessionOffersArmed(false);
    closeLevelUp();
    expect(claimPostSessionOffer(NOW)).toBeNull();

    await finishLesson(1, 2);
    expect(isExamLevelOfferDue()).toBe(false);
    await finishLesson(1);
    closeLevelUp();
    expect(claimPostSessionOffer(NOW)).toBe("exam_level");
    await finishLesson(2);
    expect(isExamLevelOfferDue()).toBe(false);
  });

  test("a failed read of the course afterwards still keeps the passed lesson", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const read = jest.spyOn(examRepository, "getResult").mockImplementation(() => {
      throw new Error("database is locked");
    });
    const readAll = jest
      .spyOn(studyContentRepository, "getScriptLessonProgress")
      .mockImplementation(() => {
        throw new Error("database is locked");
      });
    expect(await finishLesson()).toMatchObject({ passed: true });
    read.mockRestore();
    readAll.mockRestore();
    warn.mockRestore();
    expect(studyContentRepository.getScriptLessonProgress()[SCRIPT_LESSONS[0].id]?.status).toBe(
      "completed"
    );
  });

  test("not with an exam result or another level", async () => {
    await finishLesson();
    useAppStore.setState({ examLevel: "strict" });
    expect(isExamLevelOfferDue()).toBe(false);
    useAppStore.setState({ examLevel: "normal" });
    expect(isExamLevelOfferDue()).toBe(true);
    examRepository.recordOutcome({
      examKey: "phase_script",
      examType: "script_phase",
      passed: false,
      level: "normal",
      scorePct: 40,
      missedWordIds: [],
    });
    expect(isExamLevelOfferDue()).toBe(false);
  });

  test.each([
    ["a reader who kept Normaal is not asked again", "normal", false],
    ["everyone else is asked", undefined, true],
  ] as const)("%s", async (_name, examLevel, isDue) => {
    completeOnboardingWithPreferences({
      learnerProfile: "reader",
      scriptSpeakingMode: "all",
      dailyGoal: "calm",
      examLevel,
    });
    await finishLesson();
    expect(isExamLevelOfferDue()).toBe(isDue);
  });

  test("a failed key skips to the reminder", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const close = jest.spyOn(examLevelOfferRepository, "close").mockImplementation(() => {
      throw new Error("disk full");
    });
    await finishLesson();
    closeLevelUp();
    expect(claimPostSessionOffer(NOW)).toBe("reminder");
    close.mockRestore();
    warn.mockRestore();
  });

  test("after closing the app on the choice, the next lesson only brings the reminder", async () => {
    await finishLesson();
    closeLevelUp();
    expect(claimPostSessionOffer(NOW)).toBe("exam_level");
    useAppStore.getState().setPostSessionOffersArmed(false);
    await finishLesson(1);
    closeLevelUp();
    expect(isExamLevelOfferDue()).toBe(false);
    expect(claimPostSessionOffer(NOW)).toBe("reminder");
  });

  test("erasing everything also clears what waits in memory, and a new start asks again", async () => {
    await finishLesson();
    closeLevelUp();
    claimPostSessionOffer(NOW);
    updateUserPreferences({ examLevel: "strict" });
    useAppStore.getState().setSaveOfferArmed(true);
    useAppStore.getState().setExamLevelOfferArmed(true);
    useAppStore.getState().setOnboardingDraft({
      stepIndex: 3,
      profile: "reader",
      dailyGoal: "calm",
      examLevel: "strict",
      optedSilentOnMicStep: false,
    });
    progressBackupRepository.resetAllUserProgress();
    hydrateStoreFromReplacedProgress();
    expect(useAppStore.getState()).toMatchObject({
      examLevelOfferArmed: false,
      reminderOfferArmed: false,
      saveOfferArmed: false,
      onboardingDraft: null,
      examLevel: "normal",
    });
    await finishLesson();
    expect(isExamLevelOfferDue()).toBe(true);
  });
});

describe("claiming the reminder offer", () => {
  const originalOs = Platform.OS;
  afterEach(() => Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs }));

  test.each<[string, ReminderDelivery | null, boolean]>([
    ["android", "allowed", true],
    ["android", "askable", true],
    ["android", null, true],
    ["android", "blocked", false],
    ["web", "askable", false],
  ])("%s with permission %s: %s", (os, delivery, expected) => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: os });
    useAppStore.setState({ reminderDelivery: delivery, reminderOfferArmed: true });
    expect(claimReminderOffer(NOW)).toBe(expected);
    expect(reminderRepository.getState().offerCount).toBe(expected ? 1 : 0);
  });

  test("not without a passed session, nor after a choice in Settings", () => {
    expect(claimReminderOffer(NOW)).toBe(false);
    useAppStore.setState({ reminderOfferArmed: true });
    reminderRepository.savePreset("off");
    expect(claimReminderOffer(NOW)).toBe(false);
  });
});
