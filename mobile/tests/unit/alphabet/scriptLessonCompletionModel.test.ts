import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";

const mockGetSpeakingSummary = jest.fn();
const mockRecordLessonCompletion = jest.fn(async () => undefined);

jest.mock("../../../src/core/db/repositories", () => ({
  examRepository: {},
  studyContentRepository: {},
  scriptSpeakingRepository: { getSpeakingSummary: () => mockGetSpeakingSummary() },
}));
jest.mock("../../../src/engine/tracker", () => ({
  recordLessonCompletion: () => mockRecordLessonCompletion(),
}));

const finishCatchUp = () =>
  completeScriptLessonSession({
    deck: { lesson: SCRIPT_LESSONS[0], steps: [], totalQuizQuestions: 0 } as never,
    finalCorrect: 0,
    finalSpeakBonusXp: 8,
    isSpeakingCatchUpMode: true,
    isRemediationMode: false,
    isWeakMode: false,
    allScriptItemIds: ["alpha_01"],
    pendingSpeakPersist: Promise.resolve(),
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
