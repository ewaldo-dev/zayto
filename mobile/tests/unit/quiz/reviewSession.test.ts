import { DueReviewCard } from "../../../src/core/db/repositories";
import { ReviewQuizSession } from "../../../src/features/quiz/sessions/BaseQuizSession";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeDueCard(idx: number, overrides: Partial<DueReviewCard> = {}): DueReviewCard {
  return {
    word: SAMPLE_WORDS[idx % SAMPLE_WORDS.length],
    status: "learning",
    correctStreak: 1,
    intervalDays: 1,
    repetitions: 1,
    lapses: 0,
    avgResponseMs: 1200,
    passedPillars: ["vocabulary"],
    ...overrides,
  };
}

describe("ReviewQuizSession (modality & silent mode)", () => {
  test("selects audio_only when listening pillar is not yet passed and silentMode is false", () => {
    const cards = [makeDueCard(0, { passedPillars: ["vocabulary"] })];
    const session = new ReviewQuizSession(cards, SAMPLE_WORDS, false);
    const steps = session.getSteps();

    expect(steps).toHaveLength(1);
    expect(steps[0].type).toBe("audio_only");
  });

  test("never generates audio_only steps when silentMode is true", () => {
    const cards = [
      makeDueCard(0, { passedPillars: ["vocabulary"] }),
      makeDueCard(1, {
        repetitions: 4,
        passedPillars: ["vocabulary", "listening", "serto_reading", "grammar_roots"],
      }),
    ];
    const session = new ReviewQuizSession(cards, SAMPLE_WORDS, true);
    const steps = session.getSteps();

    expect(steps).toHaveLength(2);
    for (const step of steps) {
      expect(step.type).not.toBe("audio_only");
    }
  });

  test("a lapsed word shows its Latin support again, however often it was practised", () => {
    const [step] = new ReviewQuizSession(
      [makeDueCard(0, { repetitions: 9, correctStreak: 0, passedPillars: [] })],
      SAMPLE_WORDS,
      false
    ).getSteps();
    expect(step).toMatchObject({ type: "surayt_to_nl", repetitions: 0 });
  });

  test("almost mastered words hide the vowels, like words in review", () => {
    const stepFor = (status: DueReviewCard["status"]) =>
      new ReviewQuizSession([makeDueCard(0, { status })], SAMPLE_WORDS, false).getSteps()[0];
    expect(stepFor("almost_mastered").useUnvocalizedSerto).toBe(true);
    expect(stepFor("mastered").useUnvocalizedSerto).toBe(true);
    expect(stepFor("learning").useUnvocalizedSerto).toBe(false);
  });

  describe("missing pillars", () => {
    const firstStep = (overrides: Partial<DueReviewCard>, silentMode = false) =>
      new ReviewQuizSession(
        [makeDueCard(0, { status: "almost_mastered", correctStreak: 5, ...overrides })],
        SAMPLE_WORDS,
        silentMode,
        true
      ).getSteps()[0];

    test("silent mode offers vocabulary when listening cannot complete the word", () => {
      for (const repetitions of [5, 6, 7]) {
        const step = firstStep(
          { repetitions, passedPillars: ["serto_reading", "grammar_roots"] },
          true
        );
        expect(step).toMatchObject({ type: "surayt_to_nl", skillPillar: "vocabulary" });
      }
    });

    test("a word without audio gets vocabulary as its third pillar", () => {
      const word = { ...SAMPLE_WORDS[0], audioUrl: null, audioAltUrl: null };
      const step = firstStep({ word, passedPillars: ["serto_reading", "grammar_roots"] });
      expect(step.type).toBe("surayt_to_nl");
    });

    test("a word with three pillars rotates on and never needs a fourth", () => {
      const step = firstStep({
        repetitions: 5,
        passedPillars: ["serto_reading", "grammar_roots", "listening"],
      });
      expect(step.type).not.toBe("surayt_to_nl");
    });

    test("offers listening first when audio can be played", () => {
      expect(firstStep({ passedPillars: ["serto_reading", "grammar_roots"] }).type).toBe(
        "audio_only"
      );
    });
  });
});
