import { persistLessonStepAttempt } from "../../../src/features/lesson/model/lessonAnswerPersister";
import { recordDialogueAttempt, recordExerciseAttempt } from "../../../src/engine/tracker";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import type { SentenceRow } from "../../../src/db/schema";
import type { LessonStep } from "../../../src/engine/lessonSession";

jest.mock("../../../src/engine/tracker", () => ({
  recordDialogueAttempt: jest.fn(),
  recordExerciseAttempt: jest.fn(),
}));

const mockedRecordDialogueAttempt = recordDialogueAttempt as jest.MockedFunction<
  typeof recordDialogueAttempt
>;

const MOCK_SENTENCE: SentenceRow = {
  id: "s_pair_1",
  lessonId: "lesson_03_slomo",
  sourceSection: "1.3.1",
  suraytLat: "Šlomo, ono Afrem yo.",
  suraytSerto: "ܫܠܳܡܐ، ܐܳܢܐ ܐܰܦܪܶܡ ܝܐ.",
  suraytSertoUnvocalized: "ܫܠܡܐ، ܐܢܐ ܐܦܪܡ ܝܐ.",
  translationNl: "Hallo, ik ben Afrem.",
  translationEn: "Hello, I am Afrem.",
  translationDe: "Hallo, ich bin Afrem.",
  category: "dialogue",
  audioUrl: "https://textbook.surayt.com/en/files/1.mp3",
  audioAltUrl: null,
  audioVerified: 1,
  audioLocal: null,
  wordTokensJson: '["Šlomo","ono","Afrem","yo"]',
  sentenceKind: "conversation",
  audioBytes: 25000,
  buildChunksJson: null,
  sourceOrder: 1,
};

describe("persistLessonStepAttempt paired Block D1+D2", () => {
  beforeEach(() => {
    mockedRecordDialogueAttempt.mockReset();
  });

  test("passes xpReward: 0 on deferred D1 and awards default XP once on paired D2", async () => {
    mockedRecordDialogueAttempt.mockResolvedValueOnce(0).mockResolvedValueOnce(10);

    const d1Outcomes: Record<string, boolean> = {};

    const d1Step: LessonStep = {
      stepKey: "s_pair_1_d1",
      type: "dialogue_listen",
      skillPillar: "listening",
      sentence: { ...MOCK_SENTENCE },
      options: [],
      defersSentencePractice: true,
    };

    const d2Step: LessonStep = {
      stepKey: "s_pair_1_d2",
      type: "sentence_build",
      skillPillar: "grammar_roots",
      sentence: { ...MOCK_SENTENCE },
      options: [],
      sentenceBuild: {
        targetChunks: [],
        bankChips: [],
        expectedLatinNorm: "slomo ono afrem yo",
        expectedSertoNorm: "ܫܠܡܐ ܐܢܐ ܐܦܪܡ ܝܐ",
      },
      pairedWithDialogueListen: true,
    };

    const xp1 = await persistLessonStepAttempt({
      step: d1Step,
      isCorrect: true,
      responseTimeMs: 2500,
      d1OutcomesBySentence: d1Outcomes,
    });
    const xp2 = await persistLessonStepAttempt({
      step: d2Step,
      isCorrect: true,
      responseTimeMs: 3200,
      d1OutcomesBySentence: d1Outcomes,
    });

    expect(xp1 + xp2).toBe(10);
    expect(mockedRecordDialogueAttempt).toHaveBeenNthCalledWith(1, true, {
      sentenceId: "s_pair_1",
      responseTimeMs: 2500,
      skillPillar: "listening",
      skipSentencePractice: true,
      xpReward: 0,
    });
    expect(mockedRecordDialogueAttempt).toHaveBeenNthCalledWith(2, true, {
      sentenceId: "s_pair_1",
      responseTimeMs: 3200,
      skillPillar: "grammar_roots",
      dialogueIsCorrect: true,
    });
  });

  test("warns and defaults d1Passed to false when paired D1 outcome is missing", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockedRecordDialogueAttempt.mockResolvedValueOnce(0);

    const d2Step: LessonStep = {
      stepKey: "s_pair_missing_d2",
      type: "sentence_build",
      skillPillar: "grammar_roots",
      sentence: { ...MOCK_SENTENCE, id: "s_pair_missing" },
      options: [],
      sentenceBuild: {
        targetChunks: [],
        bankChips: [],
        expectedLatinNorm: "slomo ono afrem yo",
        expectedSertoNorm: "ܫܠܡܐ ܐܢܐ ܐܦܪܡ ܝܐ",
      },
      pairedWithDialogueListen: true,
    };

    try {
      await persistLessonStepAttempt({
        step: d2Step,
        isCorrect: true,
        responseTimeMs: 2100,
        d1OutcomesBySentence: {},
      });

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining("Missing paired D1 outcome for sentence s_pair_missing")
      );
      expect(mockedRecordDialogueAttempt).toHaveBeenCalledWith(true, {
        sentenceId: "s_pair_missing",
        responseTimeMs: 2100,
        skillPillar: "grammar_roots",
        dialogueIsCorrect: false,
      });
    } finally {
      warnSpy.mockRestore();
    }
  });
});

test.each([true, false])("passes help on a word step (%s)", async (wasAssisted) => {
  const record = jest.mocked(recordExerciseAttempt);
  record.mockResolvedValue({ xpEarned: 5 } as never);
  await persistLessonStepAttempt({
    step: {
      stepKey: "w",
      type: "audio_only",
      skillPillar: "listening",
      word: SAMPLE_WORDS[0],
      options: [],
    },
    isCorrect: true,
    responseTimeMs: 900,
    wasAssisted,
    d1OutcomesBySentence: {},
  });
  expect(record).toHaveBeenLastCalledWith(expect.objectContaining({ wasAssisted }));
});

test.each([
  ["word", { type: "audio_only", word: SAMPLE_WORDS[0], options: [] }],
  ["D1", { type: "dialogue_listen", sentence: MOCK_SENTENCE, options: [] }],
  ["D2", { type: "sentence_build", sentence: MOCK_SENTENCE, options: [] }],
])("hands a failed save of a %s step to the caller", async (_kind, step) => {
  jest.mocked(recordExerciseAttempt).mockRejectedValueOnce(new Error("SQLITE_BUSY"));
  mockedRecordDialogueAttempt.mockRejectedValueOnce(new Error("SQLITE_BUSY"));
  await expect(
    persistLessonStepAttempt({
      step: { stepKey: "failing", skillPillar: "listening", ...step } as LessonStep,
      isCorrect: true,
      responseTimeMs: 900,
      d1OutcomesBySentence: {},
    })
  ).rejects.toThrow("SQLITE_BUSY");
});
