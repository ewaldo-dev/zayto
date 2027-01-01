import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import {
  examRepository,
  studyContentRepository,
  trackerRepository,
} from "../../../src/core/db/repositories";
import { recordLessonCompletion } from "../../../src/engine/tracker";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

const LESSON = SCRIPT_LESSONS[0];

const finish = (finalCorrect: number) =>
  completeScriptLessonSession({
    deck: { lesson: LESSON, steps: [], totalQuizQuestions: 10 } as never,
    finalCorrect,
    finalSpeakBonusXp: 0,
    finalSpokenCount: 0,
    isSpeakingCatchUpMode: false,
    isRemediationMode: false,
    isWeakMode: false,
    allScriptItemIds: [],
    pendingSpeakPersist: Promise.resolve(),
  });

const readXp = () => trackerRepository.getStatsSnapshot("2999-01-01").totalXp;
const isDone = () =>
  studyContentRepository.getScriptLessonProgress()[LESSON.id]?.status === "completed";

beforeEach(async () => {
  await setupDb();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("storing a script lesson result", () => {
  test("a failed XP write takes the lesson status back too", async () => {
    const write = jest
      .spyOn(trackerRepository as never, "upsertDailyActivity")
      .mockImplementationOnce(() => {
        throw new Error("database or disk is full");
      });

    expect(await finish(10)).toMatchObject({ isSaved: false, isEarned: false });
    expect(isDone()).toBe(false);
    expect(readXp()).toBe(0);

    write.mockRestore();
    expect(await finish(10)).toMatchObject({ isSaved: true, passed: true, isEarned: true });
    expect(isDone()).toBe(true);
    expect(readXp()).toBe(40);
  });

  test("a failure after the write keeps the result saved, so XP is booked once", async () => {
    jest.spyOn(useAppStore.getState(), "setPostSessionOffersArmed").mockImplementation(() => {
      throw new Error("refresh failed");
    });
    await expect(recordLessonCompletion(40)).resolves.toBeUndefined();
    expect(readXp()).toBe(40);
  });

  test("repeating a passed lesson with too few right is not earned", async () => {
    await finish(10);
    expect(await finish(6)).toMatchObject({
      passed: false,
      isSaved: true,
      wasAlreadyPassed: true,
      isEarned: false,
    });
    expect(isDone()).toBe(true);
  });

  test("a failed first run is stored without being passed", async () => {
    expect(await finish(6)).toMatchObject({
      passed: false,
      isSaved: true,
      wasAlreadyPassed: false,
    });
    expect(isDone()).toBe(false);
    expect(examRepository.getResult("phase_script")).toBeNull();
  });
});
