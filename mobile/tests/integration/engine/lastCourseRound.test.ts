import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import {
  progressBackupRepository,
  studyContentRepository,
  trackerRepository,
} from "../../../src/core/db/repositories";
import { USER_META_KEYS_TO_CLEAR } from "../../../src/dev/DevSeedRepository";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { findScriptRound } from "../../../src/features/alphabet/engine/scriptRounds";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { completeLessonRound } from "../../../src/features/lesson/model/lessonRoundCompletion";
import { useBesidePath } from "../../helpers/besidePath";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

const last = () => studyContentRepository.getLastCourseRound();

const finishWords = (sessionMode: string) =>
  completeLessonRound({
    id: "lesson_x",
    sessionMode: sessionMode as never,
    examKey: undefined,
    roundData: null,
    firstTryCorrect: 4,
    firstTryTotal: 4,
    spokenCount: 0,
    onXpEarned: () => {},
  } as never);

const finishLetters = (finalCorrect = 6, mode = {}) =>
  completeScriptLessonSession({
    deck: {
      lesson: SCRIPT_LESSONS[0],
      round: findScriptRound(SCRIPT_LESSONS[0].id, 1),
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
    ...mode,
  });

beforeEach(async () => {
  await setupDb();
  useBesidePath();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

test("only a finished round of words or letters takes the turn, passed or not", async () => {
  expect(last()).toBeNull();
  await finishLetters(1);
  expect(last()).toBe("letters");
  for (const mode of ["remediation", "speaking", "write_training"]) await finishWords(mode);
  expect(last()).toBe("letters");
  await finishWords("normal");
  expect(last()).toBe("words");
  await finishLetters(6, { isWeakMode: true });
  await finishLetters(6, { isRemediationMode: true });
  expect(last()).toBe("words");
});

test("a round that could not be stored does not take the turn", async () => {
  await finishWords("normal");
  jest.spyOn(trackerRepository as never, "upsertDailyActivity").mockImplementationOnce(() => {
    throw new Error("database or disk is full");
  });
  await finishLetters();
  expect(last()).toBe("words");
});

test("starting over, a restored backup and another preset forget the turn", async () => {
  await finishLetters();
  const snapshot = progressBackupRepository.exportProgressSnapshot(0);
  expect(snapshot.appMeta.map((entry) => entry.key)).not.toContain("last_course_round");
  progressBackupRepository.restoreProgressSnapshot(snapshot, "import");
  expect(last()).toBeNull();
  await finishLetters();
  progressBackupRepository.resetAllUserProgress();
  expect(last()).toBeNull();
  expect(USER_META_KEYS_TO_CLEAR).toContain("last_course_round");
});

test("the path that teaches the script first stores no turn", async () => {
  jest.restoreAllMocks();
  await finishWords("normal");
  await finishLetters();
  expect(last()).toBeNull();
});
