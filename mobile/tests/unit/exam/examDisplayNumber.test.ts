import type { WordRow } from "../../../src/db/schema";

const mockWords: WordRow[] = Array.from({ length: 8 }, (_, idx) => ({
  id: `word_${idx + 1}`,
  lessonId: "lesson_5",
  sourceSection: "2.1",
  suraytLat: `shlomo ${idx + 1}`,
  suraytLatSearch: `shlomo ${idx + 1}`,
  suraytSerto: "ܫܠܳܡܳܐ",
  suraytSertoUnvocalized: "ܫܠܡܐ",
  rootRadicals: null,
  partOfSpeech: "noun",
  gender: null,
  pluralLat: null,
  pluralSerto: null,
  translationNl: `hallo ${idx + 1}`,
  translationEn: `hello ${idx + 1}`,
  translationDe: `hallo ${idx + 1}`,
  audioUrl: null,
  audioAltUrl: null,
  audioVerified: 0,
  audioLocal: null,
  cefrLevel: "A1",
  category: "alledaags",
  priorityTier: 1,
}));

jest.mock("../../../src/core/db/repositories", () => ({
  lessonRepository: {
    getByPhaseRange: () => [{ id: "lesson_5", orderIndex: 5 }],
    getWordsOrderedByWeakness: () => mockWords,
    getDialogueSentencesForLessons: () => [],
    getSentenceWordLinks: () => ({}),
    getCurriculumWordIdsUpToOrder: () => [],
  },
  wordRepository: {
    getForLesson: () => mockWords,
    getDistractorPool: () => mockWords,
  },
}));

import { generatePhaseExam } from "../../../src/engine/examEngine";

describe("generatePhaseExam display numbering", () => {
  test("uses getDisplayPhaseNumber for phase exam title matching the Learning Path jump pill", () => {
    const exam = generatePhaseExam(2);
    expect(exam).not.toBeNull();
    expect(exam?.examKey).toBe("phase_2");
    expect(exam?.title).toBe("Fasetoets 3: Eerste zinnen & praatjes");
  });

  test("handles double-digit display phase numbers consistently (phase.id = 9 -> Fasetoets 10)", () => {
    const exam = generatePhaseExam(9);
    expect(exam).not.toBeNull();
    expect(exam?.examKey).toBe("phase_9");
    expect(exam?.title).toBe("Fasetoets 10: Vloeiend spreken");
  });
});
