import { act, renderHook, waitFor } from "@testing-library/react-native";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import { seedSampleAlphabet } from "../repositories/devSeedTestHelpers";
import { examRepository, studyContentRepository } from "../../../src/core/db/repositories";
import { readScriptPhaseSummary } from "../../../src/engine/learningProgressReader";
import type { ScriptExamMode } from "../../../src/features/alphabet/engine/scriptExamEngine";
import { useScriptExamController } from "../../../src/features/alphabet/hooks/useScriptExamController";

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

  test("a first failure after the lessons still asks for remediation", async () => {
    seedSampleAlphabet(await setupDb());
    expect(await takeExam("phase", false)).toBe(false);
    expect(examRepository.getResult(EXAM_KEY)).toMatchObject({
      passed: false,
      needsRemediation: true,
    });
  });
});
