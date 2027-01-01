import { buildPhaseExamResultNoteNl } from "../../../src/features/exam/model/examEntryModel";
import { shouldCollapsePhaseByDefault } from "../../../src/features/learning-path/engine/learnPathLayoutModel";
import { buildChapterNodeModel } from "../../../src/features/learning-path/engine/learnPathPhaseModel";
import { getWordQuizPromptLabel } from "../../../src/features/quiz/model/quizPromptLabels";

const chapter = (displayStatus: string, isRecommended: boolean) =>
  ({
    id: "lesson_02",
    orderIndex: 2,
    titleNl: "Les 2",
    learnedWords: 0,
    totalWords: 4,
    chapterState: "upcoming",
    isResumed: false,
    displayStatus,
    isRecommended,
  }) as never;

const noteOf = (lesson: never) =>
  buildChapterNodeModel({ lesson, isFirst: false, activeLessonId: null, completedStories: {} })
    .statusNoteNl;

describe("surfaces of the skipped word check", () => {
  test("names a check and its explanation, and keeps the retry label", () => {
    expect(getWordQuizPromptLabel({ type: "surayt_to_nl", isCheck: true })).toBe(
      "Controle: kies de vertaling"
    );
    expect(getWordQuizPromptLabel({ type: "intro", isExplanation: true })).toBe("Even uitleg");
    expect(
      getWordQuizPromptLabel({
        type: "surayt_to_nl",
        isCheck: true,
        overrideWithRetryLabel: true,
      })
    ).toBe("Nog een keer proberen");
  });

  test("marks a recommended chapter only while it is still skipped", () => {
    expect(noteOf(chapter("skipped", true))).toBe("Overgeslagen, aangeraden");
    expect(noteOf(chapter("skipped", false))).toBe("Overgeslagen");
    expect(noteOf(chapter("in_progress", true))).toBeUndefined();
  });

  test("keeps a passed phase open while it holds a recommendation", () => {
    const phase = (lesson: never) =>
      ({ phaseExamPassed: true, phaseExamKey: "phase_1", lessons: [lesson] }) as never;
    expect(shouldCollapsePhaseByDefault(phase(chapter("skipped", true)), null, null)).toBe(false);
    expect(shouldCollapsePhaseByDefault(phase(chapter("skipped", false)), null, null)).toBe(true);
  });

  test("says after a skipping exam that the check can be turned off", () => {
    const phase = (skippedChapters: number) =>
      ({ phase: { id: 1 }, phaseExamPassed: true, skippedChapters }) as never;
    const hint = "Soms vragen we in een les zo'n woord. Uitzetten kan in Instellingen.";

    expect(buildPhaseExamResultNoteNl(true, phase(2), false, true)).toContain(hint);
    expect(buildPhaseExamResultNoteNl(true, phase(0), false, true)).not.toContain(hint);
    expect(buildPhaseExamResultNoteNl(true, phase(2), true, true)).not.toContain(hint);
    expect(buildPhaseExamResultNoteNl(true, phase(2), false, false)).not.toContain(hint);
  });
});
