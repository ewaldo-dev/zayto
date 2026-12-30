import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { StudyContentRepository } from "../../../src/core/db/repositories";
import {
  cultureNotes,
  grammarSections,
  lessonExercises,
  lessons,
  readingTexts,
  verbConjugations,
  words,
} from "../../../src/db/schema";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

describe("StudyContentRepository queries (in-memory sql.js)", () => {
  test("StudyContentRepository hydrates grammar, culture, readings, exercises, and conjugations", async () => {
    const { db } = await createTestDrizzleDb();
    const contentRepo = new StudyContentRepository(db as any);

    db.insert(lessons)
      .values({
        id: "lesson_08_zabno",
        slug: "zabno",
        titleNl: "Les 8: Tijd & De Klok",
        titleSuraytLat: "Zabno",
        titleSuraytSerto: "ܙܰܒܢܐ",
        locationTheme: "Ḥaḥ",
        orderIndex: 8,
        coursePart: 1,
        sourceSection: "1.8",
        descriptionNl: "Tijd en getallen",
      })
      .run();

    db.insert(words).values(SAMPLE_WORDS[0]).run();
    db.insert(verbConjugations)
      .values({
        wordId: SAMPLE_WORDS[0].id,
        tense: "Presens",
        person: "3. m.",
        suraytLat: "goraš",
        suraytSerto: "ܓܳܪܰܫ",
      })
      .run();

    db.insert(grammarSections)
      .values({
        id: "gram_1_8_3",
        lessonId: "lesson_08_zabno",
        sourceSection: "1.8.3",
        orderIndex: 1,
        titleNl: "Grammatica",
        titleSuraytLat: "Turọṣ mamlo",
        titleSuraytSerto: "ܬܘܪܳܨ ܡܰܡܠܐ",
        summaryNl: "Uitleg over tijd.",
        blocksJson: JSON.stringify({
          paragraphs: ["Uitleg over tijd."],
          tables: [[[{ text: "ḥa", audios: ["https://textbook.surayt.com/files/1.mp3"] }]]],
        }),
      })
      .run();

    db.insert(cultureNotes)
      .values({
        id: "cult_1_8_4",
        lessonId: "lesson_08_zabno",
        sourceSection: "1.8.4",
        category: "numbers",
        titleNl: "Getallen",
        bodyNl: "Tellen van 1 tot 10.",
        tablesJson: JSON.stringify([[[{ text: "1", audios: [] }]]]),
        audioUrlsJson: JSON.stringify(["https://textbook.surayt.com/files/1.mp3"]),
        imagesJson: "[]",
      })
      .run();

    db.insert(readingTexts)
      .values({
        id: "read_3_1",
        orderIndex: 1,
        sourceSection: "3.1",
        titleSuraytLat: "I tašciṯo",
        titleSuraytSerto: "ܐܝ ܬܰܫܥܝܬ݂ܐ",
        titleNl: "Het verhaal",
        paragraphsJson: JSON.stringify([
          {
            serto: "ܟܷܬܘܰܐ ܚܕ݂ܐ ܩܰܫܬܐ",
            latin: "Këtwa ḥḏo qašto",
            nl: "Er was een oude vrouw",
            audio_url: "https://textbook.surayt.com/files/9001.mp3",
            audio_alt_url: null,
            audio_verified: 1,
          },
        ]),
        commentaryNl: "Toelichting.",
        exercisesJson: JSON.stringify([
          {
            id: "ex_3_1_01",
            source_section: "3.1.2",
            exercise_number: 1,
            instruction_nl: "Beantwoord de vragen",
            items: [{ cells: ["Vraag 1"], audio_candidates: [] }],
          },
        ]),
      })
      .run();

    db.insert(lessonExercises)
      .values({
        id: "ex_1_8_6_01",
        lessonId: "lesson_08_zabno",
        sourceSection: "1.8.6",
        exerciseNumber: 1,
        instructionNl: "Oefening 1",
        itemsJson: JSON.stringify([{ cells: ["1", "ḥa"], audio_candidates: [] }]),
      })
      .run();

    const gram = contentRepo.getGrammarByLessonId("lesson_08_zabno");
    expect(gram).toHaveLength(1);
    expect(gram[0].blocks.paragraphs).toEqual(["Uitleg over tijd."]);
    expect(gram[0].blocks.tables[0][0][0].text).toBe("ḥa");

    const cult = contentRepo.getCultureByLessonId("lesson_08_zabno");
    expect(cult).toHaveLength(1);
    expect(cult[0].audioUrls).toEqual(["https://textbook.surayt.com/files/1.mp3"]);

    const reading = contentRepo.getReadingTextById("read_3_1");
    expect(reading?.paragraphs[0].audioVerified).toBe(true);
    expect(reading?.exercises[0].instructionNl).toBe("Beantwoord de vragen");

    expect(contentRepo.getExercisesByLessonId("lesson_08_zabno")).toHaveLength(1);
    expect(contentRepo.getVerbConjugationsByWordId(SAMPLE_WORDS[0].id)).toHaveLength(1);
    expect(contentRepo.getWordIdsWithConjugations().has(SAMPLE_WORDS[0].id)).toBe(true);
  });

  test("StudyContentRepository persists alphabet quiz best score and reading milestones", async () => {
    const { db } = await createTestDrizzleDb();
    const contentRepo = new StudyContentRepository(db as any);

    expect(contentRepo.getAlphabetQuizBestScore()).toBeNull();
    expect(contentRepo.recordAlphabetQuizScore(70)).toBe(70);
    expect(contentRepo.recordAlphabetQuizScore(90)).toBe(90);
    // Lower subsequent score preserves the historical highest score
    expect(contentRepo.recordAlphabetQuizScore(80)).toBe(90);
    expect(contentRepo.getAlphabetQuizBestScore()).toBe(90);

    expect(contentRepo.getCompletedReadingIds().size).toBe(0);
    expect(contentRepo.toggleReadingCompleted("read_3_1")).toBe(true);
    expect(contentRepo.toggleReadingCompleted("read_3_2")).toBe(true);
    expect(Array.from(contentRepo.getCompletedReadingIds()).sort()).toEqual([
      "read_3_1",
      "read_3_2",
    ]);

    // Toggling an already completed reading marks it unread
    expect(contentRepo.toggleReadingCompleted("read_3_1")).toBe(false);
    expect(Array.from(contentRepo.getCompletedReadingIds())).toEqual(["read_3_2"]);

    // Script lesson milestones: < 80% stays in_progress, >= 80% completes and preserves bestScore
    const failRun = contentRepo.recordScriptLessonCompletion("script_01_letters_a", 65);
    expect(failRun).toEqual({ passed: false, bestScore: 65 });
    expect(contentRepo.getScriptLessonProgress()["script_01_letters_a"]).toEqual({
      status: "in_progress",
      bestScore: 65,
    });

    const passRun = contentRepo.recordScriptLessonCompletion("script_01_letters_a", 92);
    expect(passRun).toEqual({ passed: true, bestScore: 92 });

    // Lower voluntary retake preserves completed status and historical bestScore
    const lowerRetake = contentRepo.recordScriptLessonCompletion("script_01_letters_a", 70);
    expect(lowerRetake).toEqual({ passed: true, bestScore: 92 });
    expect(contentRepo.getScriptLessonProgress()["script_01_letters_a"]).toEqual({
      status: "completed",
      bestScore: 92,
    });

    // Skip flag persistence
    expect(contentRepo.isScriptPhaseSkipped()).toBe(false);
    contentRepo.setScriptPhaseSkipped(true);
    expect(contentRepo.isScriptPhaseSkipped()).toBe(true);
    contentRepo.setScriptPhaseSkipped(false);
    expect(contentRepo.isScriptPhaseSkipped()).toBe(false);
  });
});
