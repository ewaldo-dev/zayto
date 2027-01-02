import { act, renderHook, waitFor } from "@testing-library/react-native";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import { seedSampleAlphabet } from "../repositories/devSeedTestHelpers";
import {
  analyticsRepository,
  examRepository,
  studyContentRepository,
} from "../../../src/core/db/repositories";
import {
  readLearningProgress,
  readScriptPhaseSummary,
} from "../../../src/engine/learningProgressReader";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import type { ScriptExamMode } from "../../../src/features/alphabet/engine/scriptExamEngine";
import { useScriptExamController } from "../../../src/features/alphabet/hooks/useScriptExamController";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { readReminderDestination } from "../../../src/features/reminders/engine/reminderTapEngine";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPronunciation: jest.fn(), stop: jest.fn() },
}));

const EXAM_KEY = "phase_script";

async function takeExam(mode: ScriptExamMode, isCorrect: boolean) {
  const { result, unmount } = await renderHook(() => useScriptExamController(mode));
  const total = result.current.questions.length;
  expect(total).toBeGreaterThan(0);
  for (let i = 0; i < total; i += 1) {
    await act(async () => {
      const question = result.current.currentQuestion!;
      result.current.submitAnswer(isCorrect ? question.correctOptionId : "wrong");
    });
  }
  await waitFor(() => expect(result.current.evaluation?.passed).toBe(isCorrect));
  const { isRepeat } = result.current;
  await unmount();
  return isRepeat;
}

function expectPartTwoStaysOpen() {
  expect(examRepository.getActiveSession(EXAM_KEY)).toBeNull();
  expect(readScriptPhaseSummary()).toMatchObject({
    isPhaseFullyPassed: true,
    phaseExamNeedsRemediation: false,
  });
}

describe("repeating Fasetoets 1", () => {
  test("passed early, repeated in the short version, failed: nothing is lost", async () => {
    seedSampleAlphabet(await setupDb());
    expect(await takeExam("placement", true)).toBe(false);
    expect(examRepository.getResult(EXAM_KEY)).toMatchObject({ passed: true, bestScore: 100 });

    expect(await takeExam("phase", false)).toBe(true);
    expect(examRepository.getResult(EXAM_KEY)).toMatchObject({
      passed: true,
      bestScore: 100,
      needsRemediation: false,
      remediationWordIds: [],
    });
    expectPartTwoStaysOpen();
  });

  test("old skipped progress without a result: failing opens no remediation", async () => {
    seedSampleAlphabet(await setupDb());
    studyContentRepository.setScriptPhaseSkipped(true);

    expect(await takeExam("phase", false)).toBe(true);
    expect(examRepository.getResult(EXAM_KEY)).toBeNull();
    expectPartTwoStaysOpen();

    // The next try starts right away instead of behind a remediation gate.
    const { result } = await renderHook(() => useScriptExamController("phase"));
    expect(result.current.needsRemediationGate).toBe(false);
    expect(result.current.isRunning).toBe(true);
  });

  test("passing early keeps the answered signs in the review", async () => {
    seedSampleAlphabet(await setupDb());
    studyContentRepository.saveOnboardingPreferences({
      completed: true,
      legalAcceptedAt: "2026-01-01",
    });
    await takeExam("placement", true);

    const later = Date.now() + 400 * 86_400_000;
    expect(analyticsRepository.getDueScriptReviewCount(later)).toBeGreaterThan(0);
    const clock = jest.spyOn(Date, "now").mockReturnValue(later);
    expect(readReminderDestination(["(tabs)"])).toMatchObject({ pathname: "/review-session" });
    clock.mockRestore();
  });

  test("a first failure after the lessons still asks for remediation", async () => {
    seedSampleAlphabet(await setupDb());
    expect(await takeExam("phase", false)).toBe(false);
    expect(examRepository.getResult(EXAM_KEY)).toMatchObject({
      passed: false,
      needsRemediation: true,
    });
  });
});

describe("the starting point after Fasetoets 1", () => {
  test("passing early is saved without a tap, and a script lesson keeps Part 2 open", async () => {
    seedSampleAlphabet(await setupDb());
    expect(readLearningProgress().isScriptGateActive).toBe(true);
    await takeExam("placement", true);

    // Only the database is read here, as after closing and reopening the app.
    expect(readLearningProgress().isScriptGateActive).toBe(false);
    expect(readScriptPhaseSummary().activeLesson?.id).toBe(SCRIPT_LESSONS[0].id);

    studyContentRepository.recordScriptLessonCompletion(SCRIPT_LESSONS[0].id, 30, false);
    expect(readLearningProgress().isScriptGateActive).toBe(false);
    studyContentRepository.recordScriptLessonCompletion(SCRIPT_LESSONS[0].id, 100, true);
    expect(readLearningProgress().isScriptGateActive).toBe(false);
    expect(readScriptPhaseSummary().activeLesson?.id).toBe(SCRIPT_LESSONS[1].id);
  });
});

describe("the next script lesson after a failed early exam", () => {
  async function finishLesson(idx: number) {
    const summary = await completeScriptLessonSession({
      deck: { lesson: SCRIPT_LESSONS[idx], steps: [], totalQuizQuestions: 10 } as never,
      finalCorrect: 10,
      finalSpeakBonusXp: 0,
      finalSpokenCount: 0,
      isSpeakingCatchUpMode: false,
      isRemediationMode: false,
      isWeakMode: false,
      allScriptItemIds: [],
      pendingSpeakPersist: Promise.resolve(),
    });
    return summary.scriptProgress;
  }

  test("skips lessons that are ticked off and ends at the exam", async () => {
    await setupDb();
    const tickedOff = [0, 1, 2, 4];
    for (const idx of tickedOff) {
      studyContentRepository.recordScriptLessonCompletion(SCRIPT_LESSONS[idx].id, 80, true);
    }
    expect((await finishLesson(3))?.nextLesson?.id).toBe(SCRIPT_LESSONS[5].id);
    expect(await finishLesson(5)).toMatchObject({
      completedLessons: 6,
      nextLesson: null,
      isScriptExamPassed: false,
    });
  });

  test("repeating a lesson after passing goes on in order", async () => {
    await setupDb();
    studyContentRepository.setScriptPhaseSkipped(true);
    expect(await finishLesson(2)).toMatchObject({
      nextLesson: { id: SCRIPT_LESSONS[3].id },
      isScriptExamPassed: true,
    });
  });
});
