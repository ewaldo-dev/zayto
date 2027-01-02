import { useBesidePath } from "../../helpers/besidePath";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import {
  progressBackupRepository,
  studyContentRepository,
  trackerRepository,
} from "../../../src/core/db/repositories";
import { readScriptPhaseSummary } from "../../../src/engine/learningProgressReader";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { findScriptRound } from "../../../src/features/alphabet/engine/scriptRounds";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

const LESSON = SCRIPT_LESSONS[0];

const finish = (number: number, finalCorrect = 6) =>
  completeScriptLessonSession({
    deck: {
      lesson: LESSON,
      round: findScriptRound(LESSON.id, number),
      steps: [],
      totalQuizQuestions: 6,
    } as never,
    finalCorrect,
    finalSpeakBonusXp: 0,
    finalSpokenCount: 0,
    isSpeakingCatchUpMode: false,
    isRemediationMode: false,
    isWeakMode: false,
    allScriptItemIds: [],
    pendingSpeakPersist: Promise.resolve(),
  });

const lessonStatus = () => studyContentRepository.getScriptLessonProgress()[LESSON.id]?.status;
const passedRounds = () => readScriptPhaseSummary().lessons[0].passedRoundNumbers.length;

beforeEach(async () => {
  await setupDb();
  useBesidePath();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

test("the lesson is done only after all of its rounds, in any order", async () => {
  await finish(3);
  await finish(1);
  expect([lessonStatus(), passedRounds()]).toEqual([undefined, 2]);
  await finish(1);
  expect([lessonStatus(), passedRounds()]).toEqual([undefined, 2]);
  await finish(2);
  expect([lessonStatus(), passedRounds()]).toEqual(["completed", 3]);
});

test("a failed round counts nothing, and failing a repeat takes nothing away", async () => {
  expect(await finish(1, 2)).toMatchObject({ passed: false, isSaved: true });
  expect(passedRounds()).toBe(0);
  await finish(1);
  expect(await finish(1, 2)).toMatchObject({ passed: false, wasAlreadyPassed: true });
  expect(passedRounds()).toBe(1);
});

test("a failed XP write takes the round and the lesson back too", async () => {
  await finish(1);
  await finish(2);
  jest.spyOn(trackerRepository as never, "upsertDailyActivity").mockImplementationOnce(() => {
    throw new Error("database or disk is full");
  });
  expect(await finish(3)).toMatchObject({ isSaved: false });
  expect([lessonStatus(), passedRounds()]).toEqual([undefined, 2]);
});

test("a backup brings the rounds back", async () => {
  await finish(1);
  const snapshot = progressBackupRepository.exportProgressSnapshot(0);
  progressBackupRepository.resetAllUserProgress();
  expect(passedRounds()).toBe(0);
  progressBackupRepository.restoreProgressSnapshot(snapshot, "import");
  expect(passedRounds()).toBe(1);
});
