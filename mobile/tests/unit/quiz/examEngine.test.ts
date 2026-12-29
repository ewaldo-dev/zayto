import {
  evaluateExam,
  ExamAnswer,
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
  test("passes when total score >= 80% and every pillar >= 60%", () => {
    const questions = makeQuestions();
    const answers: ExamAnswer[] = questions.map((q) => ({
      questionId: q.id,
      wordId: q.word.id,
      pillar: q.pillar,
      isCorrect: true,
      responseTimeMs: 2000,
    }));

    const res = evaluateExam(questions, answers);
    expect(res.passed).toBe(true);
    expect(res.totalPct).toBe(100);
    expect(res.missedWordIds).toHaveLength(0);
  });

  test("fails when one pillar drops below 60% despite high scores on other pillars", () => {
    const questions = makeQuestions();
    // 4/6 = 67% overall, and listening = 0/2 = 0%
    const answers: ExamAnswer[] = questions.map((q) => ({
      questionId: q.id,
      wordId: q.word.id,
      pillar: q.pillar,
      isCorrect: q.pillar !== "listening",
      responseTimeMs: 2500,
    }));

    const res = evaluateExam(questions, answers);
    expect(res.passed).toBe(false);
    const listening = res.pillarScores.find((p) => p.pillar === "listening");
    expect(listening?.passed).toBe(false);
    expect(res.missedWordIds).toEqual(expect.arrayContaining(["w_mes", "w_televisie"]));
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
      ]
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
