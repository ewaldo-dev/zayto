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
});
