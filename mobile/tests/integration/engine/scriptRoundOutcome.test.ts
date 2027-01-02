import { srsCards, lessons, lessonWords, words } from "../../../src/db/schema";
import { studyContentRepository, trackerRepository } from "../../../src/core/db/repositories";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { findScriptRound } from "../../../src/features/alphabet/engine/scriptRounds";
import { completeScriptLessonSession } from "../../../src/features/alphabet/model/scriptLessonCompletionModel";
import { useBesidePath } from "../../helpers/besidePath";
import { setupTrackerDb } from "../../setup/trackerHarness";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

let db: Awaited<ReturnType<typeof setupTrackerDb>>;

// Olaf 1 and Beth 2 belong to round 1, Dolath 7 to round 2.
const WORDS = { abo: "\u0710\u0712\u0710", ado: "\u0710\u0715\u0710", bab: "\u0712\u0710\u0712" };

beforeEach(async () => {
  db = await setupTrackerDb();
  useBesidePath();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  db.insert(lessons)
    .values({
      id: "ch1",
      slug: "ch1",
      titleNl: "Hallo",
      titleSuraytLat: "",
      titleSuraytSerto: "",
      locationTheme: "",
      orderIndex: 1,
      coursePart: 1,
      sourceSection: "",
      descriptionNl: "",
    })
    .run();
  Object.entries(WORDS).forEach(([id, suraytSerto], orderIndex) => {
    db.insert(words)
      .values({
        id,
        lessonId: "ch1",
        suraytLat: id,
        suraytLatSearch: id,
        suraytSertoUnvocalized: suraytSerto,
        partOfSpeech: "noun",
        translationEn: id,
        translationDe: id,
        suraytSerto,
        translationNl: id,
      } as never)
      .run();
    db.insert(lessonWords).values({ lessonId: "ch1", wordId: id, orderIndex }).run();
  });
});

afterEach(() => jest.restoreAllMocks());

const practise = (...ids: string[]) =>
  ids.forEach((id) =>
    db
      .insert(srsCards)
      .values({ itemType: "word", itemId: id, lastReviewedAt: 5, nextReviewAt: 9 } as never)
      .run()
  );

const finish = (number: number, finalCorrect = 6) =>
  completeScriptLessonSession({
    deck: {
      lesson: SCRIPT_LESSONS[0],
      round: findScriptRound(SCRIPT_LESSONS[0].id, number),
      steps: [],
      introCards: [],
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

test("the round ends with practised words it opened, and the real next step", async () => {
  practise("abo", "ado");
  const first = await finish(1);
  expect(first.roundOutcome?.opened.shown.map((w) => w.id)).toEqual(["abo"]);
  expect(first.roundOutcome?.known.titleNl).toBe("Je kent nu 3 letters");
  expect(first.roundOutcome?.next?.labelNl).toBe("Verder met woorden");
  const second = await finish(2);
  expect(second.roundOutcome?.opened.shown.map((w) => w.id)).toEqual(["ado"]);
});

test("the learner who never practised a word sees no words", async () => {
  expect((await finish(1)).roundOutcome?.opened).toEqual({ shown: [], otherCount: 0 });
});

test("a failed round opens nothing, and words stay one tap away", async () => {
  practise("abo");
  const { roundOutcome, passed } = await finish(1, 1);
  expect(passed).toBe(false);
  expect(roundOutcome?.opened.shown).toEqual([]);
  expect(roundOutcome?.next?.labelNl).toBe("Verder met woorden");
});

test("a round that could not be stored has no outcome to celebrate", async () => {
  practise("abo");
  jest.spyOn(trackerRepository as never, "upsertDailyActivity").mockImplementationOnce(() => {
    throw new Error("database or disk is full");
  });
  const summary = await finish(1);
  expect(summary).toMatchObject({ isSaved: false, isEarned: false });
  expect(summary.roundOutcome).toBeUndefined();
  expect(studyContentRepository.getScriptRoundProgress()).toEqual({});
});
