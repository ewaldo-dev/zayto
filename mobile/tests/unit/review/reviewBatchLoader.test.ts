import type { SkillPillar, WordRow } from "../../../src/db/schema";
import { loadReviewBatch } from "../../../src/features/review/model/reviewBatchLoader";
import { useAppStore } from "../../../src/store/useAppStore";
import { useBesidePath } from "../../helpers/besidePath";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

const mockCards = jest.fn();
const mockMissed = jest.fn((): { wordId: string; skillPillar: SkillPillar }[] => []);

jest.mock("../../../src/core/db/repositories", () => ({
  wordRepository: {
    getDistractorPool: () =>
      jest.requireActual<typeof import("../../fixtures/words.fixture")>(
        "../../fixtures/words.fixture"
      ).SAMPLE_WORDS,
  },
  alphabetRepository: { getAllLetters: () => [], getAllVowels: () => [] },
  analyticsRepository: { getReviewCardsByIds: (ids: string[]) => mockCards(ids) },
  missedWordsRepository: { getMissedToday: () => mockMissed() },
  examRepository: { getResult: () => null },
  studyContentRepository: {
    getScriptLessonProgress: () => ({}),
    getScriptRoundProgress: () => ({}),
    isScriptPhaseSkipped: () => false,
  },
}));

const card = (word: Partial<WordRow> = {}, passedPillars: SkillPillar[] = []) => ({
  word: { ...SAMPLE_WORDS[0], audioUrl: "https://example.test/a.mp3", ...word },
  status: "learning",
  repetitions: 0,
  correctStreak: 0,
  passedPillars,
});

/** The question for one card whose mistake of today was on `pillar`. */
function questionFor(pillar: SkillPillar | null, cardValue = card(), silentMode = false) {
  mockCards.mockReturnValue([cardValue]);
  mockMissed.mockReturnValue(pillar ? [{ wordId: cardValue.word.id, skillPillar: pillar }] : []);
  return loadReviewBatch("missed", silentMode, false, [cardValue.word.id]).steps[0];
}

beforeEach(() => useAppStore.setState({ scriptMode: "dual" }));

describe("question of a mistakes round", () => {
  test("asks the missed meaning again, also after other skills passed", () => {
    expect(questionFor("vocabulary", card({}, ["vocabulary"])).type).toBe("surayt_to_nl");
  });

  test("asks a missed listening question again", () => {
    expect(questionFor("listening").type).toBe("audio_only");
  });

  test("asks a missed reading question again", () => {
    expect(questionFor("serto_reading").type).toBe("serto_only_to_nl");
  });

  test("asks a missed production question again", () => {
    expect(questionFor("grammar_roots")).toMatchObject({ skillPillar: "grammar_roots" });
  });

  test("finds the skill of a word after the tenth mistake of the day", () => {
    const words = [card({ id: "w_11" }), card({ id: "w_12" })];
    mockCards.mockReturnValue(words);
    mockMissed.mockReturnValue(
      Array.from({ length: 12 }, (_, i) => ({
        wordId: `w_${i + 1}`,
        skillPillar: "serto_reading" as const,
      }))
    );
    const { steps } = loadReviewBatch("missed", false, false, ["w_11", "w_12"]);
    expect(steps.map((step) => step.type)).toEqual(["serto_only_to_nl", "serto_only_to_nl"]);
  });

  test.each([
    ["listening in silent mode", "listening", card(), true, "dual"],
    ["listening without audio", "listening", card({ audioUrl: null }), false, "dual"],
    ["reading with Latin only", "serto_reading", card(), false, "latin_only"],
    ["reading without Serto", "serto_reading", card({ suraytSerto: "" }), false, "dual"],
    ["no known skill", null, card(), false, "dual"],
  ] as const)("keeps the usual choice for %s", (_label, pillar, value, silentMode, scriptMode) => {
    useAppStore.setState({ scriptMode });
    expect(questionFor(pillar, value, silentMode).type).toBe("surayt_to_nl");
  });
});

describe("a mistakes round beside the script", () => {
  afterEach(() => jest.restoreAllMocks());

  test("does not ask Serto reading again while the word is not readable", () => {
    useBesidePath();
    const learned = card({}, ["vocabulary", "listening"]);
    expect(questionFor("serto_reading", learned)).toMatchObject({
      type: "nl_to_surayt_type",
      latinOnly: true,
    });
  });
});
