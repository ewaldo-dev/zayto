import { LessonRepository } from "../../../src/core/db/repositories/LessonRepository";
import { lessons, sentences } from "../../../src/db/schema";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

function seedLesson(
  db: Awaited<ReturnType<typeof createTestDrizzleDb>>["db"],
  id: string,
  order: number
) {
  db.insert(lessons)
    .values({
      id,
      slug: id,
      titleNl: `Les ${order}`,
      titleSuraytLat: `Lesson ${order}`,
      titleSuraytSerto: "ܗܶܪܓܳܐ",
      locationTheme: "stad",
      cefrLevel: "A1",
      orderIndex: order,
      coursePart: 2,
      sourceSection: `1.${order}`,
      descriptionNl: "Testles",
    })
    .run();
}

describe("LessonRepository dialogue sentence eligibility and no LIMIT 12 cap", () => {
  it("returns eligible sentences beyond index 12 and filters titles, instructions, and duplicates", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      seedLesson(db, "lesson_03_slomo", 3);

      // Seed 12 early rows: 2 titles, 1 instruction, 1 duplicate, 8 normal
      for (let i = 1; i <= 12; i++) {
        db.insert(sentences)
          .values({
            id: `s_early_${i}`,
            lessonId: "lesson_03_slomo",
            sourceSection: "1.3.1",
            suraytLat: i <= 2 ? "Šlomo" : `Zin vroeg ${i}`,
            suraytSerto: "ܫܠܳܡܐ",
            suraytSertoUnvocalized: "ܫܠܡܐ",
            translationNl:
              i === 3
                ? "Laat de muis over de afbeeldingen bewegen."
                : i === 4
                  ? "Vroege zin 1"
                  : i === 5
                    ? "Vroege zin 1"
                    : `Vroege zin ${i}`,
            translationEn: "",
            translationDe: "",
            cefrLevel: "A1",
            category: "dialoog",
            audioUrl: `https://textbook.surayt.com/files/early_${i}.mp3`,
            audioVerified: 1,
            wordTokensJson: '["zin"]',
            sentenceKind: i <= 2 ? "title_audio" : i === 3 ? "instruction" : "dialogue",
            audioBytes: i <= 2 ? 359_443 : 35_000,
          })
          .run();
      }

      // Seed 12 late rows (positions 13-24) that used to be dropped by LIMIT 12
      for (let i = 13; i <= 24; i++) {
        db.insert(sentences)
          .values({
            id: `s_late_${i}`,
            lessonId: "lesson_03_slomo",
            sourceSection: "1.3.1",
            suraytLat: `Mën kosaymitu ${i}?`,
            suraytSerto: "ܡܷܢ",
            suraytSertoUnvocalized: "ܡܢ",
            translationNl: `Late zin ${i}`,
            translationEn: "",
            translationDe: "",
            cefrLevel: "A1",
            category: "dialoog",
            audioUrl: `https://textbook.surayt.com/files/late_${i}.mp3`,
            audioVerified: 1,
            wordTokensJson: '["men","kosaymitu"]',
            sentenceKind: "dialogue",
            audioBytes: 36_000,
          })
          .run();
      }

      const repo = new LessonRepository(db as any);
      const result = repo.getDialogueSentencesForLessons(["lesson_03_slomo"]);
      const ids = new Set(result.map((s) => s.id));

      // All 12 late rows must now be returned
      for (let i = 13; i <= 24; i++) {
        expect(ids.has(`s_late_${i}`)).toBe(true);
      }
      // Titles, instructions, and duplicate must be excluded
      expect(ids.has("s_early_1")).toBe(false);
      expect(ids.has("s_early_2")).toBe(false);
      expect(ids.has("s_early_3")).toBe(false);
      // 8 unique early + 12 late = 20
      expect(result).toHaveLength(20);
    } finally {
      sqlDb.close();
    }
  });

  it("filters ineligible rows when falling back to parent chapter sentences", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      seedLesson(db, "lesson_03_slomo", 3);
      seedLesson(db, "lesson_03b_voorstellen", 4);

      db.insert(sentences)
        .values([
          {
            id: "s_parent_title",
            lessonId: "lesson_03_slomo",
            suraytLat: "Šlomo",
            suraytSerto: "ܫܠܳܡܐ",
            suraytSertoUnvocalized: "ܫܠܡܐ",
            translationNl: "Hallo",
            translationEn: "",
            translationDe: "",
            cefrLevel: "A1",
            category: "dialoog",
            audioUrl: "https://textbook.surayt.com/files/21211.mp3",
            wordTokensJson: '["šlomo"]',
            sentenceKind: "title_audio",
            audioBytes: 359_443,
          },
          {
            id: "s_parent_clean",
            lessonId: "lesson_03_slomo",
            suraytLat: "Tawdi, ṭawwe na.",
            suraytSerto: "ܬܰܘܕܺܝ",
            suraytSertoUnvocalized: "ܬܘܕܝ",
            translationNl: "Dank je wel, het gaat goed.",
            translationEn: "",
            translationDe: "",
            cefrLevel: "A1",
            category: "dialoog",
            audioUrl: "https://textbook.surayt.com/files/16254.mp3",
            wordTokensJson: '["tawdi","tawwe"]',
            sentenceKind: "dialogue",
            audioBytes: 37_926,
          },
        ])
        .run();

      const repo = new LessonRepository(db as any);
      const fallback = repo.getDialogueSentencesForLessons(["lesson_03b_voorstellen"]);
      expect(fallback.map((s) => s.id)).toEqual(["s_parent_clean"]);
    } finally {
      sqlDb.close();
    }
  });

  it("returns empty array when a chapter contains only ineligible sentences", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      seedLesson(db, "lesson_10_muklo", 10);
      db.insert(sentences)
        .values([
          {
            id: "s_only_title",
            lessonId: "lesson_10_muklo",
            suraytLat: "Muklo",
            suraytSerto: "ܡܽܘܟܠܳܐ",
            suraytSertoUnvocalized: "ܡܘܟܠܐ",
            translationNl: "eten",
            translationEn: "",
            translationDe: "",
            cefrLevel: "A1",
            category: "dialoog",
            audioUrl: "https://textbook.surayt.com/en/files/19380.mp3",
            wordTokensJson: '["muklo"]',
            sentenceKind: "title_audio",
            audioBytes: 161_740,
          },
          {
            id: "s_only_inst",
            lessonId: "lesson_10_muklo",
            suraytLat: "Makrax u cebugro",
            suraytSerto: "ܡܰܟܪܰܟ݂",
            suraytSertoUnvocalized: "ܡܟܪܟ",
            translationNl: "Laat de muis over de afbeeldingen bewegen.",
            translationEn: "",
            translationDe: "",
            cefrLevel: "A1",
            category: "dialoog",
            audioUrl: "https://textbook.surayt.com/en/files/19382.mp3",
            wordTokensJson: '["makrax"]',
            sentenceKind: "instruction",
            audioBytes: 68_548,
          },
        ])
        .run();

      const repo = new LessonRepository(db as any);
      expect(repo.getDialogueSentencesForLessons(["lesson_10_muklo"])).toEqual([]);
    } finally {
      sqlDb.close();
    }
  });
});
