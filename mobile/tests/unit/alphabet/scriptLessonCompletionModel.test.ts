import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { useAppStore } from "../../../src/store/useAppStore";

const mockGetSpeakingSummary = jest.fn();
// Runs the write that the real function stores in the transaction of the XP.
const mockRecordLessonCompletion = jest.fn(
  async (_xp: number, _armOffers?: boolean, alsoWrite?: (tx: unknown) => void) => {
    alsoWrite?.(undefined);
  }
);
const mockRecordScript = jest.fn((_id: string, _pct: number, passed: boolean) => ({
  passed,
  isFirstPass: false,
  bestScore: _pct,
}));

jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: {},
  studyContentRepository: {
    recordScriptLessonCompletion: (id: string, pct: number, passed: boolean) =>
      mockRecordScript(id, pct, passed),
  },
  scriptSpeakingRepository: { getSpeakingSummary: () => mockGetSpeakingSummary() },
}));
jest.mock("../../../src/engine/learningProgressReader", () => ({
  readScriptPhaseSummary: () => ({
    completedCount: 2,
    totalCount: 6,
    isPhaseFullyPassed: false,
    activeLesson: null,
  }),
}));
jest.mock("../../../src/engine/tracker", () => ({
  recordLessonCompletion: (...args: Parameters<typeof mockRecordLessonCompletion>) =>
    mockRecordLessonCompletion(...args),
}));

const finishCatchUp = (finalSpokenCount = 2) =>
  completeScriptLessonSession({
    deck: { lesson: SCRIPT_LESSONS[0], steps: [], totalQuizQuestions: 0 } as never,
    finalCorrect: 0,
    finalSpeakBonusXp: finalSpokenCount > 0 ? 8 : 0,
    finalSpokenCount,
    isSpeakingCatchUpMode: true,
    isRemediationMode: false,
    isWeakMode: false,
    allScriptItemIds: ["alpha_01"],
    pendingSpeakPersist: Promise.resolve(),
  });

test.each([
  [4, false],
  [5, true],
])("weak-letter practice with %i of 10 right: earned is %s", async (finalCorrect, isEarned) => {
  const summary = await completeScriptLessonSession({
    deck: { lesson: SCRIPT_LESSONS[0], steps: [], totalQuizQuestions: 10 } as never,
    finalCorrect,
    finalSpeakBonusXp: 0,
    finalSpokenCount: 0,
    isSpeakingCatchUpMode: false,
    isRemediationMode: false,
    isWeakMode: true,
    allScriptItemIds: [],
    pendingSpeakPersist: Promise.resolve(),
  });
  expect(summary).toMatchObject({ passed: true, isSaved: true, isEarned });
});

describe("speaking catch-up summary", () => {
  beforeEach(() => jest.clearAllMocks());

  test("reports the spoken coverage", async () => {
    mockGetSpeakingSummary.mockReturnValue({ spokenCount: 14, totalCount: 38 });
    expect(await finishCatchUp()).toMatchObject({
      earnedXp: 8,
      spokenCoverage: { spoken: 14, total: 38 },
    });
  });

  test.each([
    [0, false],
    [1, true],
  ])("%i spoken sounds: earned is %s", async (finalSpokenCount, isEarned) => {
    mockGetSpeakingSummary.mockReturnValue({ spokenCount: 14, totalCount: 38 });
    expect(await finishCatchUp(finalSpokenCount)).toMatchObject({ isEarned });
  });

  test("still ends the round and keeps the XP when SQLite fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockGetSpeakingSummary.mockImplementation(() => {
      throw new Error("database is locked");
    });
    const summary = await finishCatchUp();
    expect(summary).toMatchObject({ passed: true, earnedXp: 8 });
    expect(summary.spokenCoverage).toBeUndefined();
    expect(mockRecordLessonCompletion).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

test.each([
  ["lenient", 13, 13, true],
  ["lenient", 12, 13, false],
  ["normal", 15, 15, true],
  ["normal", 14, 15, false],
  ["strict", 18, 18, true],
  ["strict", 17, 18, false],
] as const)(
  "a lesson on %s with %i of 20 right (pass mark %i): passed is %s",
  async (examLevel, finalCorrect, _required, passed) => {
    useAppStore.setState({ examLevel });
    const summary = await completeScriptLessonSession({
      deck: { lesson: SCRIPT_LESSONS[0], steps: [], totalQuizQuestions: 20 } as never,
      finalCorrect,
      finalSpeakBonusXp: 0,
      finalSpokenCount: 0,
      isSpeakingCatchUpMode: false,
      isRemediationMode: false,
      isWeakMode: false,
      allScriptItemIds: [],
      pendingSpeakPersist: Promise.resolve(),
    });
    expect(mockRecordScript).toHaveBeenLastCalledWith(
      SCRIPT_LESSONS[0].id,
      finalCorrect * 5,
      passed
    );
    expect(summary).toMatchObject({
      passed,
      earnedXp: finalCorrect * 3 + (passed ? 10 : 0),
      requirement: { level: examLevel, correct: finalCorrect, total: 20 },
    });
  }
);
