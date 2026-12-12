import {
  AlphabetLetterItem,
  AlphabetVowelItem,
  DueReviewCard,
} from "../../../src/core/db/repositories";
import { WordRow } from "../../../src/db/schema";
import {
  buildLessonSteps,
  convertWordWriteStepToFallback,
  isWordWritable,
} from "../../../src/engine/lessonSession";
import { buildAlphabetQuiz } from "../../../src/features/alphabet/engine/alphabetQuiz";
import {
  buildScriptLessonDeck,
  convertWriteStepsForSkipMode,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
  LessonQuizSession,
  RefreshQuizSession,
  ReviewQuizSession,
  WordWritingQuizSession,
} from "../../../src/features/quiz/sessions/BaseQuizSession";
import { WRITING_PASS_THRESHOLD } from "../../../src/features/writing/model/writingTypes";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

const REAL_SERTO_CODES = [
  0x0710, 0x0712, 0x0713, 0x0715, 0x0717, 0x0718, 0x0719, 0x071a, 0x071b, 0x071d, 0x071f, 0x0720,
  0x0721, 0x0722, 0x0723, 0x0725, 0x0726, 0x0728, 0x0729, 0x072a, 0x072b, 0x072c,
];
const EXTENDED_ORDERS = new Set([3, 5, 6, 8, 12, 17, 24, 29, 31]);

const ALPHABET_LETTERS: AlphabetLetterItem[] = Array.from({ length: 31 }, (_, idx) => {
  const order = idx + 1;
  const isExtended = EXTENDED_ORDERS.has(order);
  const baseChar = String.fromCodePoint(REAL_SERTO_CODES[idx % REAL_SERTO_CODES.length]);
  return {
    id: `alpha_${String(order).padStart(2, "0")}`,
    orderSyriac: order,
    orderLatin: order,
    nameLat: `Letter${order}`,
    latinChar: `c${order}`,
    latinUpper: `C${order}`,
    phoneticValue: `p${order}`,
    sertoIsolated: isExtended ? `${baseChar}\u0742` : baseChar,
    sertoInitial: `${baseChar}\u200D`,
    sertoMedial: `\u200D${baseChar}\u200D`,
    sertoFinal: `\u200D${baseChar}`,
    joiningType: order % 4 === 0 ? "right_only" : "dual",
    exampleInitialSerto: "",
    exampleMedialSerto: "",
    exampleFinalSerto: "",
    isBegadkefat: isExtended,
    begadkefatExamples: [],
    pronunciationNoteNl: `Uitleg voor letter ${order}.`,
    examples: [],
    audioUrl: isExtended ? null : `https://textbook.surayt.com/files/${14200 + order}.mp3`,
    audioAltUrl: null,
    audioVerified: !isExtended,
    audioKind: isExtended ? "none" : "letter_name",
    audioExampleLabel: "",
  };
});

const ALPHABET_VOWELS: AlphabetVowelItem[] = [
  {
    id: "v1",
    orderIndex: 1,
    system: "surayt",
    nameLat: "Pthoho",
    latinValue: "a",
    symbolSerto: "\u0730",
    position: "above",
    isShort: false,
    explanationNl: "a",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  },
  {
    id: "v2",
    orderIndex: 2,
    system: "surayt",
    nameLat: "Zqofo",
    latinValue: "o",
    symbolSerto: "\u0733",
    position: "above",
    isShort: false,
    explanationNl: "o",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  },
  {
    id: "v3",
    orderIndex: 3,
    system: "surayt",
    nameLat: "Rboso",
    latinValue: "e",
    symbolSerto: "\u0736",
    position: "above",
    isShort: false,
    explanationNl: "e",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  },
  {
    id: "v4",
    orderIndex: 4,
    system: "surayt",
    nameLat: "Hboso",
    latinValue: "i",
    symbolSerto: "\u073a",
    position: "above",
    isShort: false,
    explanationNl: "i",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  },
  {
    id: "v5",
    orderIndex: 5,
    system: "surayt",
    nameLat: "Esoso",
    latinValue: "u",
    symbolSerto: "\u073d",
    position: "above",
    isShort: false,
    explanationNl: "oe",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
  },
];

function makeWord(id: string, serto: string, lat: string, nl: string): WordRow {
  return {
    ...SAMPLE_WORDS[0],
    id,
    suraytSerto: serto,
    suraytSertoUnvocalized: serto,
    suraytLat: lat,
    suraytLatSearch: lat.toLowerCase(),
    translationNl: nl,
  };
}

function makeDueCard(
  word: WordRow,
  status: DueReviewCard["status"],
  repetitions: number,
  passedPillars: DueReviewCard["passedPillars"]
): DueReviewCard {
  return {
    word,
    status,
    repetitions,
    intervalDays: status === "mastered" ? 30 : status === "review" ? 7 : 1,
    easinessFactor: 2.5,
    lapses: 0,
    avgResponseMs: 1200,
    passedPillars,
  };
}

const WRITABLE_WORDS: WordRow[] = [
  makeWord("w1", "ܒܰܝܬܐ", "bayto", "huis"),
  makeWord("w2", "ܫܠܳܡܐ", "šlomo", "vrede"),
  makeWord("w3", "ܐܰܒܳܐ", "abo", "vader"),
  makeWord("w4", "ܕܰܪ", "dar", "deur"),
  makeWord("w5", "ܦ݁ܠܰܢ", "plan", "plan"),
  makeWord("w6", "ܟܬ݂ܳܘܐ", "kṯowo", "boek"),
  makeWord("w7", "ܠܶܒܐ", "lebo", "hart"),
  makeWord("w8", "ܝܰܘܡܐ", "yawmo", "dag"),
];

const UNWRITABLE_WORD = makeWord("w_unwritable", "ܐ", "a", "eenletter");

describe("App-wide writing rollout (70% threshold, alphabet, lessons, SRS)", () => {
  it("exports a single central 70% pass threshold", () => {
    expect(WRITING_PASS_THRESHOLD).toBe(70);
  });

  describe("Alphabet lessons & practice rollout", () => {
    it("replaces quiz slots with 2-3 write prompts in all 6 script lessons without adding steps", () => {
      for (const def of SCRIPT_LESSONS) {
        const withWriting = buildScriptLessonDeck(def.id, ALPHABET_LETTERS, ALPHABET_VOWELS, {
          writingMuted: false,
          rng: () => 0.42,
        })!;
        const withoutWriting = buildScriptLessonDeck(def.id, ALPHABET_LETTERS, ALPHABET_VOWELS, {
          writingMuted: true,
          rng: () => 0.42,
        })!;

        expect(withWriting.writePrompts.length).toBeGreaterThanOrEqual(2);
        expect(withWriting.writePrompts.length).toBeLessThanOrEqual(3);
        expect(withWriting.steps.length).toBe(withoutWriting.steps.length);

        // Skipping writing mid-lesson converts every remaining write step into a quiz step
        const skipped = convertWriteStepsForSkipMode(
          withWriting.steps,
          0,
          ALPHABET_LETTERS,
          ALPHABET_VOWELS,
          () => 0.42
        );
        expect(skipped.length).toBe(withWriting.steps.length);
        expect(skipped.some((s) => s.kind === "write")).toBe(false);
      }
    });

    it("mixes 2 write_letter steps in regular alphabet practice, 0 in placement, and 8 in write focus", () => {
      const regular = buildAlphabetQuiz(ALPHABET_LETTERS, ALPHABET_VOWELS, {
        count: 10,
        includeWriting: true,
        rng: () => 0.3,
      });
      expect(regular).toHaveLength(10);
      expect(regular.filter((q) => q.type === "write_letter")).toHaveLength(2);

      const placement = buildAlphabetQuiz(ALPHABET_LETTERS, ALPHABET_VOWELS, {
        count: 10,
        includeWriting: false,
        rng: () => 0.3,
      });
      expect(placement).toHaveLength(10);
      expect(placement.filter((q) => q.type === "write_letter")).toHaveLength(0);

      const pureWrite = buildAlphabetQuiz(ALPHABET_LETTERS, ALPHABET_VOWELS, {
        count: 8,
        focus: "write",
        rng: () => 0.3,
      });
      expect(pureWrite).toHaveLength(8);
      expect(pureWrite.every((q) => q.type === "write_letter")).toBe(true);
    });
  });

  describe("Word lessons, chapter writing training, and SRS rotation", () => {
    it("mixes 1 guided word_write into regular lessons (+0 steps) and 2 faded into refresh rounds", () => {
      const batch = WRITABLE_WORDS.slice(0, 4);
      const withWriting = buildLessonSteps(
        batch,
        WRITABLE_WORDS,
        [],
        { mode: "focus", states: {} },
        false
      );
      const muted = buildLessonSteps(
        batch,
        WRITABLE_WORDS,
        [],
        { mode: "focus", states: {} },
        true
      );

      expect(withWriting.length).toBe(muted.length);
      const writeSteps = withWriting.filter((s) => s.type === "word_write");
      expect(writeSteps).toHaveLength(1);
      expect(writeSteps[0].writingStage).toBe("guided");
      expect(writeSteps[0].skillPillar).toBe("grammar_roots");

      const lessonSession = new LessonQuizSession(
        batch,
        WRITABLE_WORDS,
        [],
        { mode: "silent", states: {} },
        false
      );
      expect(lessonSession.getSteps().filter((s) => s.type === "word_write")).toHaveLength(1);

      const refresh = new RefreshQuizSession(WRITABLE_WORDS, WRITABLE_WORDS, false);
      expect(refresh.getSteps()).toHaveLength(8);
      const refreshWrites = refresh.getSteps().filter((s) => s.type === "word_write");
      expect(refreshWrites).toHaveLength(2);
      expect(refreshWrites.every((s) => s.writingStage === "faded")).toBe(true);
    });

    it("handles >= 5, < 5, and 0 writable words gracefully in WordWritingQuizSession", () => {
      const full = new WordWritingQuizSession(WRITABLE_WORDS, 5).getSteps();
      expect(full).toHaveLength(5);
      expect(full.map((s) => s.writingStage)).toEqual([
        "guided",
        "guided",
        "faded",
        "faded",
        "freehand",
      ]);

      // Chapter with only 3 writable words + 1 unwritable
      const small = new WordWritingQuizSession(
        [WRITABLE_WORDS[0], WRITABLE_WORDS[1], WRITABLE_WORDS[2], UNWRITABLE_WORD],
        5
      ).getSteps();
      expect(small).toHaveLength(3);
      expect(small.map((s) => s.writingStage)).toEqual(["guided", "faded", "faded"]);

      // Chapter with 0 writable words
      expect(isWordWritable(UNWRITABLE_WORD)).toBe(false);
      expect(new WordWritingQuizSession([UNWRITABLE_WORD], 5).getSteps()).toHaveLength(0);

      // Negative maxCount clamps to 0; maxCount > 5 stays at freehand instead of regressing
      expect(new WordWritingQuizSession(WRITABLE_WORDS, -1).getSteps()).toHaveLength(0);
      const sixSteps = new WordWritingQuizSession(WRITABLE_WORDS, 6).getSteps();
      expect(sixSteps).toHaveLength(6);
      expect(sixSteps[5].writingStage).toBe("freehand");
    });

    it("rotates progressive word_write in SRS for known words (max 3/round) and supports mute + fallback", () => {
      const cards: DueReviewCard[] = [
        // Brand new card (repetitions 0) -> must NOT get word_write
        makeDueCard(WRITABLE_WORDS[0], "new", 0, []),
        // Known cards eligible for guided / faded / freehand writing
        makeDueCard(WRITABLE_WORDS[1], "learning", 2, ["vocabulary", "listening", "serto_reading"]),
        makeDueCard(WRITABLE_WORDS[2], "review", 3, ["vocabulary", "listening", "serto_reading"]),
        makeDueCard(WRITABLE_WORDS[3], "mastered", 6, ["vocabulary", "listening", "serto_reading"]),
        makeDueCard(WRITABLE_WORDS[4], "mastered", 6, ["vocabulary", "listening", "serto_reading"]),
        makeDueCard(WRITABLE_WORDS[5], "review", 4, ["vocabulary", "listening", "serto_reading"]),
      ];

      const session = new ReviewQuizSession(cards, WRITABLE_WORDS, false, false);
      const steps = session.getSteps();
      expect(steps[0].type).not.toBe("word_write");

      const writeSteps = steps.filter((s) => s.type === "word_write");
      expect(writeSteps.length).toBe(3); // Capped at MAX_WRITING_PER_REVIEW_ROUND
      expect(writeSteps[0].writingStage).toBe("guided");
      expect(writeSteps[1].writingStage).toBe("faded");
      expect(writeSteps[2].writingStage).toBe("freehand");

      // Muted session produces 0 word_write steps
      const mutedSession = new ReviewQuizSession(cards, WRITABLE_WORDS, false, true);
      expect(mutedSession.getSteps().filter((s) => s.type === "word_write")).toHaveLength(0);

      // Fallback conversion preserves pillar and turns word_write into tile builder / typing
      const fallback = convertWordWriteStepToFallback(writeSteps[0]);
      expect(fallback.type).toBe("serto_tile_build");
      expect(fallback.skillPillar).toBe("grammar_roots");
      expect(fallback.writingStage).toBeUndefined();
    });
  });
});
