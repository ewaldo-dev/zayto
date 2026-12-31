import type { ExamLevel } from "../../../src/core/config/examLevelOptions";
import {
  evaluateExam,
  ExamAnswer,
  ExamPillar,
  isDialogueExamQuestion,
  WordExamQuestion,
} from "../../../src/engine/examEngine";
import { buildQuestionForWord } from "../../../src/features/exam/engine/examQuestionBuilder";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

function makeQuestions(): WordExamQuestion[] {
  return [
    {
      id: "q1",
      type: "serto_only_to_nl",
      pillar: "serto_reading",
      word: SAMPLE_WORDS[0],
      options: [],
    },
    {
      id: "q2",
      type: "serto_only_to_nl",
      pillar: "serto_reading",
      word: SAMPLE_WORDS[1],
      options: [],
    },
    {
      id: "q3",
      type: "audio_only",
      pillar: "listening",
      word: SAMPLE_WORDS[2],
      options: [],
    },
    {
      id: "q4",
      type: "audio_only",
      pillar: "listening",
      word: SAMPLE_WORDS[3],
      options: [],
    },
    {
      id: "q5",
      type: "nl_to_surayt_type",
      pillar: "production",
      word: SAMPLE_WORDS[0],
      options: [],
    },
    {
      id: "q6",
      type: "serto_tile_build",
      pillar: "production",
      word: SAMPLE_WORDS[1],
      options: [],
    },
  ];
}

describe("examEngine.evaluateExam (Conjunctive Scoring)", () => {
  test("passes with every answer right", () => {
    const questions = makeQuestions();
    const answers: ExamAnswer[] = questions.map((q) => ({
      questionId: q.id,
      wordId: q.word.id,
      pillar: q.pillar,
      isCorrect: true,
      responseTimeMs: 2000,
    }));

    const res = evaluateExam(questions, answers, "normal");
    expect(res.passed).toBe(true);
    expect(res.totalPct).toBe(100);
    expect(res.missedWordIds).toHaveLength(0);
  });

  test("fails when one pillar drops below half despite high scores on other pillars", () => {
    const questions = makeQuestions();
    // 4/6 = 67% overall, and listening = 0/2 = 0%
    const answers: ExamAnswer[] = questions.map((q) => ({
      questionId: q.id,
      wordId: q.word.id,
      pillar: q.pillar,
      isCorrect: q.pillar !== "listening",
      responseTimeMs: 2500,
    }));

    const res = evaluateExam(questions, answers, "normal");
    expect(res.passed).toBe(false);
    const listening = res.pillarScores.find((p) => p.pillar === "listening");
    expect(listening?.passed).toBe(false);
    expect(res.missedWordIds).toEqual(expect.arrayContaining(["w_mes", "w_televisie"]));
  });

  /** A chapter exam: 3 reading, 3 listening, and 6 production questions. */
  function evaluateChapter(correct: Record<ExamPillar, number>, level: ExamLevel) {
    return evaluateSized({ serto_reading: 3, listening: 3, production: 6 }, correct, level);
  }

  function evaluateSized(
    sizes: Record<ExamPillar, number>,
    correct: Record<ExamPillar, number>,
    level: ExamLevel
  ) {
    const questions: WordExamQuestion[] = [];
    const answers: ExamAnswer[] = [];
    for (const pillar of Object.keys(sizes) as ExamPillar[]) {
      for (let i = 0; i < sizes[pillar]; i++) {
        const id = `${pillar}_${i}`;
        const word = SAMPLE_WORDS[0];
        questions.push({ id, type: "audio_only", pillar, word, options: [] });
        answers.push({
          questionId: id,
          wordId: word.id,
          pillar,
          isCorrect: i < correct[pillar],
          responseTimeMs: 1000,
        });
      }
    }
    return evaluateExam(questions, answers, level);
  }

  test.each([
    ["lenient", 8, { serto_reading: 2, listening: 2, production: 4 }, true],
    ["lenient", 7, { serto_reading: 2, listening: 2, production: 3 }, false],
    ["normal", 9, { serto_reading: 3, listening: 2, production: 4 }, true],
    ["normal", 8, { serto_reading: 2, listening: 2, production: 4 }, false],
    ["strict", 11, { serto_reading: 3, listening: 2, production: 6 }, true],
    ["strict", 10, { serto_reading: 3, listening: 2, production: 5 }, false],
  ] as const)("on %s, %i of 12 decides", (level, totalCorrect, correct, passed) => {
    expect(evaluateChapter(correct, level)).toMatchObject({ totalCorrect, passed });
  });

  test("with the same total, half of every pillar decides", () => {
    const half = { serto_reading: 3, listening: 3, production: 3 };
    expect(evaluateChapter(half, "normal")).toMatchObject({ totalCorrect: 9, passed: true });
    const weakListening = { serto_reading: 3, listening: 1, production: 5 };
    expect(evaluateChapter(weakListening, "normal")).toMatchObject({
      totalCorrect: 9,
      passed: false,
    });
    expect(evaluateChapter(weakListening, "lenient").passed).toBe(false);
  });

  test("on strict, 18 of 20 passes with both mistakes among the 4 reading questions", () => {
    const sizes = { serto_reading: 4, listening: 6, production: 10 };
    const correct = { serto_reading: 2, listening: 6, production: 10 };
    expect(evaluateSized(sizes, correct, "strict")).toMatchObject({
      totalCorrect: 18,
      passed: true,
    });
  });

  test("an exam without questions never passes", () => {
    expect(evaluateExam([], [], "lenient")).toMatchObject({ totalPct: 0, passed: false });
  });

  test("a score that only rounds up to the mark does not pass", () => {
    const questions: WordExamQuestion[] = Array.from({ length: 17 }, (_, i) => ({
      id: `q${i}`,
      type: "audio_only",
      pillar: "listening",
      word: SAMPLE_WORDS[0],
      options: [],
    }));
    const answers = questions.map((q, i) => ({
      questionId: q.id,
      wordId: q.word.id,
      pillar: q.pillar,
      isCorrect: i < 11,
      responseTimeMs: 1000,
    }));
    const result = evaluateExam(questions, answers, "lenient");
    expect(result).toMatchObject({ totalPct: 65, passed: false });
  });

  test("isDialogueExamQuestion narrows dialogue questions with no placeholder word", () => {
    const dq = {
      id: "q_d_1",
      type: "dialogue_listen" as const,
      pillar: "listening" as const,
      sentence: {
        id: "s1",
        lessonId: "lesson_03_slomo",
        sourceSection: "1.3.1",
        suraytLat: "Šlomo tawdi",
        suraytSerto: "ܫܠܳܡܐ",
        suraytSertoUnvocalized: "ܫܠܡܐ",
        translationNl: "Hallo bedankt",
        translationEn: "",
        translationDe: "",
        category: "dialoog",
        audioUrl: "https://textbook.surayt.com/files/s1.mp3",
        audioAltUrl: null,
        audioVerified: 1,
        audioLocal: null,
        wordTokensJson: '["slomo","tawdi"]',
        sentenceKind: "dialogue" as const,
        audioBytes: 25_000,
        buildChunksJson: null,
        sourceOrder: 0,
      },
      options: [],
    };
    expect(isDialogueExamQuestion(dq)).toBe(true);
    expect("word" in dq).toBe(false);
    const res = evaluateExam(
      [dq],
      [
        {
          questionId: "q_d_1",
          wordId: "s1",
          pillar: "listening",
          isCorrect: false,
          responseTimeMs: 1200,
        },
      ],
      "normal"
    );
    expect(res.missedWordIds).toEqual([]);
    expect(res.missedQuestions).toHaveLength(1);
  });
});

describe("examQuestionBuilder listening questions", () => {
  test("keeps audio_only for alt-only words and falls back without any audio", () => {
    const build = (audioAltUrl: string | null) =>
      buildQuestionForWord(
        { ...SAMPLE_WORDS[0], audioUrl: null, audioAltUrl },
        "audio_only",
        SAMPLE_WORDS,
        new Set(),
        1
      );
    expect(build("https://example.com/alt.mp3").type).toBe("audio_only");
    expect(build(null).type).toBe("serto_only_to_nl");
  });
});
