import { asc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { lessons } from "../../../src/db/schema";
import { getShortLessonTitle, isActivePathLesson } from "../../../src/engine/learningPathMeta";
import { buildChapterActiveCardModel } from "../../../src/features/learning-path/components/activePathCardModel";
import { findIllegalTitleCaps } from "../../helpers/dutchTitleCase";

const FORBIDDEN_UI_CHARS = /[\u00B7\u2014]/;

describe("chapter titles in surayt.db", () => {
  let chapters: { orderIndex: number; shortTitle: string }[] = [];

  beforeAll(async () => {
    const sqlDb = await openBundledDbCopy();
    chapters = drizzle(sqlDb)
      .select()
      .from(lessons)
      .orderBy(asc(lessons.orderIndex))
      .all()
      .filter(isActivePathLesson)
      .map(({ orderIndex, titleNl }) => ({ orderIndex, shortTitle: getShortLessonTitle(titleNl) }));
    sqlDb.close();
  });

  it("gives every chapter on the path its own title", () => {
    expect(chapters).toHaveLength(45);
    expect(new Set(chapters.map((chapter) => chapter.shortTitle)).size).toBe(45);
  });

  it("enforces Dutch sentence case", () => {
    for (const { shortTitle } of chapters) {
      expect({ shortTitle, illegalCaps: findIllegalTitleCaps(shortTitle) }).toEqual({
        shortTitle,
        illegalCaps: [],
      });
    }
  });

  it("never emits forbidden UI punctuation across all chapters and all states", () => {
    for (const { orderIndex, shortTitle } of chapters) {
      for (const state of [
        { isReadyForExam: false, isNeedsRemediation: false, learnedWords: 0 },
        { isReadyForExam: false, isNeedsRemediation: false, learnedWords: 4 },
        { isReadyForExam: true, isNeedsRemediation: false, learnedWords: 16 },
        { isReadyForExam: true, isNeedsRemediation: true, learnedWords: 16 },
      ]) {
        const model = buildChapterActiveCardModel({
          orderIndex,
          shortTitle,
          titleSuraytSerto: "ܫܠܳܡܳܐ",
          titleSuraytLat: "shlomo",
          learnedWords: state.learnedWords,
          totalWords: 16,
          progressPercent: Math.round((state.learnedWords / 16) * 100),
          roundMeta: { totalRounds: 4, completedRounds: 1, currentRound: 2 },
          isReadyForExam: state.isReadyForExam,
          isNeedsRemediation: state.isNeedsRemediation,
        });

        expect(model.titleNl).toBe(shortTitle);
        if (state.isReadyForExam) {
          expect(model.kickerNl).toContain(String(orderIndex));
        } else {
          expect(model.kickerNl).toBeUndefined();
        }

        for (const text of [
          model.kickerNl ?? "",
          model.titleNl,
          model.subtitleNl ?? "",
          model.metaNl ?? "",
          model.accessibilityActionNl,
        ]) {
          expect(text).not.toMatch(FORBIDDEN_UI_CHARS);
        }
      }
    }
  });
});
