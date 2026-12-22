import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  lt,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import {
  lessons,
  lessonWords,
  SentenceRow,
  sentences,
  srsCards,
  verbConjugations,
  WordRow,
  words,
} from "../../../db/schema";
import { isPathLesson } from "../../../engine/learningPathMeta";
import { BaseRepository } from "./BaseRepository";
import { isWordLearnedForCurriculum } from "./wordQualification";

export type DictionaryLearningState = "new" | "learning" | "mastered";

export interface WordLessonRef {
  lessonId: string;
  titleNl: string | null;
  orderIndex: number;
  cefrLevel: string;
  contextTranslationNl: string | null;
}

export interface DictionaryWordEntry {
  word: WordRow;
  lessonTitleNl: string | null;
  lessonOrderIndex: number | null;
  lessons: WordLessonRef[];
  learningState: DictionaryLearningState;
  repetitions: number;
  hasConjugations: boolean;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export class WordRepository extends BaseRepository {
  getTotalWordCount(): number {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(words)
      .get();
    return row?.count ?? 0;
  }

  getByIds(wordIds: string[]): WordRow[] {
    if (!wordIds.length) return [];
    return this.db.select().from(words).where(inArray(words.id, wordIds)).all();
  }

  getForLesson(lessonId: string): WordRow[] {
    const mapped = this.db
      .select({ word: words })
      .from(lessonWords)
      .innerJoin(words, eq(words.id, lessonWords.wordId))
      .where(eq(lessonWords.lessonId, lessonId))
      .orderBy(asc(words.suraytLat))
      .all();

    if (mapped.length > 0) {
      return mapped.map((r) => r.word);
    }

    return this.db
      .select()
      .from(words)
      .where(eq(words.lessonId, lessonId))
      .orderBy(asc(words.suraytLat))
      .all();
  }

  getDistractorPool(limit = 80): WordRow[] {
    return this.db.select().from(words).orderBy(asc(words.id)).limit(limit).all();
  }

  private hasLessonWordsMapping(): boolean {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(lessonWords)
      .get();
    return (row?.count ?? 0) > 0;
  }

  getExtraPoolByCefr(excludeLessonId: string, cefrLevel: string, limit = 40): WordRow[] {
    if (this.hasLessonWordsMapping()) {
      const excludedIds = this.db
        .select({ wordId: lessonWords.wordId })
        .from(lessonWords)
        .where(eq(lessonWords.lessonId, excludeLessonId))
        .all()
        .map((r) => r.wordId);
      const condition =
        excludedIds.length > 0 && excludedIds.length <= 400
          ? and(eq(words.cefrLevel, cefrLevel), notInArray(words.id, excludedIds))
          : eq(words.cefrLevel, cefrLevel);
      if (excludedIds.length > 400) {
        const excludedSet = new Set(excludedIds);
        return this.db
          .select()
          .from(words)
          .where(condition)
          .all()
          .filter((w) => !excludedSet.has(w.id))
          .slice(0, limit);
      }
      return this.db.select().from(words).where(condition).limit(limit).all();
    }

    return this.db
      .select()
      .from(words)
      .where(and(ne(words.lessonId, excludeLessonId), eq(words.cefrLevel, cefrLevel)))
      .limit(limit)
      .all();
  }

  getSpiralReviewWords(maxOrderIndex: number, limit = 3): WordRow[] {
    const queryLimit = Math.max(limit * 4, 12);
    const rawRows = this.hasLessonWordsMapping()
      ? this.db
          .select({
            word: words,
            lapses: srsCards.lapses,
          })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .innerJoin(lessons, eq(lessons.id, lessonWords.lessonId))
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(lt(lessons.orderIndex, maxOrderIndex))
          .orderBy(desc(srsCards.lapses))
          .limit(queryLimit)
          .all()
      : this.db
          .select({
            word: words,
            lapses: srsCards.lapses,
          })
          .from(words)
          .innerJoin(lessons, eq(lessons.id, words.lessonId))
          .leftJoin(srsCards, eq(srsCards.itemId, words.id))
          .where(lt(lessons.orderIndex, maxOrderIndex))
          .orderBy(desc(srsCards.lapses))
          .limit(queryLimit)
          .all();

    const seenIds = new Set<string>();
    const out: WordRow[] = [];
    for (const r of rawRows) {
      if (seenIds.has(r.word.id)) continue;
      seenIds.add(r.word.id);
      out.push(r.word);
      if (out.length >= limit) break;
    }
    return out;
  }

  getWordOfTheDay(date = new Date()): WordRow | null {
    const countRow = this.db
      .select({ total: sql<number>`count(*)` })
      .from(words)
      .where(isNotNull(words.audioUrl))
      .get();
    const total = Number(countRow?.total ?? 0);
    if (total <= 0) return null;
    const daySeed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    const offset = daySeed % total;
    return (
      this.db
        .select()
        .from(words)
        .where(isNotNull(words.audioUrl))
        .orderBy(asc(words.id))
        .limit(1)
        .offset(offset)
        .get() ?? null
    );
  }

  searchDictionary(query: string, categoryFilter?: string | null, limit = 60): WordRow[] {
    const cleanQuery = query.trim().toLowerCase();
    const hasCategory = Boolean(categoryFilter && categoryFilter !== "all");

    if (!cleanQuery && !hasCategory) {
      return this.db.select().from(words).orderBy(asc(words.suraytLat)).limit(limit).all();
    }

    const pattern = `%${escapeLikePattern(cleanQuery)}%`;
    const searchCond = cleanQuery
      ? or(
          sql`${words.suraytLatSearch} LIKE ${pattern} ESCAPE '\\'`,
          sql`${words.suraytLat} LIKE ${pattern} ESCAPE '\\'`,
          sql`${words.suraytSerto} LIKE ${pattern} ESCAPE '\\'`,
          sql`${words.suraytSertoUnvocalized} LIKE ${pattern} ESCAPE '\\'`,
          sql`${words.rootRadicals} LIKE ${pattern} ESCAPE '\\'`,
          sql`${words.translationNl} LIKE ${pattern} ESCAPE '\\'`,
          sql`${words.translationEn} LIKE ${pattern} ESCAPE '\\'`,
          sql`${words.translationDe} LIKE ${pattern} ESCAPE '\\'`
        )
      : undefined;

    if (hasCategory && searchCond) {
      return this.db
        .select()
        .from(words)
        .where(and(searchCond, eq(words.category, categoryFilter!)))
        .limit(limit)
        .all();
    }

    if (hasCategory) {
      return this.db
        .select()
        .from(words)
        .where(eq(words.category, categoryFilter!))
        .orderBy(asc(words.suraytLat))
        .limit(limit)
        .all();
    }

    return this.db.select().from(words).where(searchCond).limit(limit).all();
  }

  /**
   * Returns the complete offline dictionary catalog enriched with multi-lesson metadata,
   * honest SRS learning state, and verb conjugation availability.
   */
  getDictionaryCatalog(): DictionaryWordEntry[] {
    const conjRows = this.db
      .select({ wordId: verbConjugations.wordId })
      .from(verbConjugations)
      .all();
    const conjugatedIds = new Set(conjRows.map((r) => r.wordId));

    const lessonLinkRows = this.db
      .select({
        wordId: lessonWords.wordId,
        lessonId: lessonWords.lessonId,
        contextTranslationNl: lessonWords.contextTranslationNl,
        titleNl: lessons.titleNl,
        orderIndex: lessons.orderIndex,
        cefrLevel: lessons.cefrLevel,
      })
      .from(lessonWords)
      .innerJoin(lessons, eq(lessons.id, lessonWords.lessonId))
      .where(gt(lessons.coursePart, 0))
      .orderBy(asc(lessons.orderIndex), asc(lessons.id))
      .all();

    const lessonsByWordId = new Map<string, WordLessonRef[]>();
    for (const link of lessonLinkRows) {
      if (!isPathLesson(link.lessonId)) continue;
      const list = lessonsByWordId.get(link.wordId) ?? [];
      list.push({
        lessonId: link.lessonId,
        titleNl: link.titleNl ?? null,
        orderIndex: link.orderIndex,
        cefrLevel: link.cefrLevel,
        contextTranslationNl: link.contextTranslationNl ?? null,
      });
      lessonsByWordId.set(link.wordId, list);
    }

    const rows = this.db
      .select({
        word: words,
        lessonTitleNl: lessons.titleNl,
        lessonOrderIndex: lessons.orderIndex,
        lessonCefrLevel: lessons.cefrLevel,
        srsStatus: srsCards.status,
        repetitions: srsCards.repetitions,
        meaningQualified: srsCards.meaningQualified,
      })
      .from(words)
      .leftJoin(lessons, eq(lessons.id, words.lessonId))
      .leftJoin(srsCards, eq(srsCards.itemId, words.id))
      .where(or(isNotNull(words.audioUrl), isNotNull(words.audioAltUrl)))
      .orderBy(asc(words.suraytLat))
      .all();

    return rows.map((row) => {
      const repetitions = row.repetitions ?? 0;
      const isLearned = isWordLearnedForCurriculum(repetitions, row.meaningQualified);
      let learningState: DictionaryLearningState = "new";
      if (isLearned && row.srsStatus === "mastered") {
        learningState = "mastered";
      } else if (isLearned) {
        learningState = "learning";
      }

      const linkedLessons = lessonsByWordId.get(row.word.id) ?? [];
      const hasPathPrimary = isPathLesson(row.word.lessonId) && row.lessonOrderIndex !== null;
      const fallbackLessons: WordLessonRef[] =
        linkedLessons.length > 0
          ? linkedLessons
          : hasPathPrimary && row.word.lessonId && row.lessonOrderIndex !== null
            ? [
                {
                  lessonId: row.word.lessonId,
                  titleNl: row.lessonTitleNl ?? null,
                  orderIndex: row.lessonOrderIndex,
                  cefrLevel: row.lessonCefrLevel ?? row.word.cefrLevel,
                  contextTranslationNl: null,
                },
              ]
            : [];

      const primaryLesson = fallbackLessons[0] ?? null;

      return {
        word: row.word,
        lessonTitleNl:
          primaryLesson?.titleNl ?? (hasPathPrimary ? row.lessonTitleNl : null) ?? null,
        lessonOrderIndex:
          primaryLesson?.orderIndex ?? (hasPathPrimary ? row.lessonOrderIndex : null) ?? null,
        lessons: fallbackLessons,
        learningState,
        repetitions,
        hasConjugations: conjugatedIds.has(row.word.id),
      };
    });
  }

  /**
   * Returns candidate translated sentences matching the word (or its plural forms)
   * in Latin transliteration or unvocalized Serto for downstream whole-word verification.
   */
  getCandidateExampleSentences(word: WordRow, limit = 18): SentenceRow[] {
    const cleanLatSearch =
      word.suraytLatSearch.trim().toLowerCase().split(/[,;/]/)[0]?.trim() ?? "";
    const cleanLatRaw = word.suraytLat.trim().toLowerCase().split(/[,;/]/)[0]?.trim() ?? "";
    const cleanSerto =
      word.suraytSertoUnvocalized
        .trim()
        .split(/[,;܆/]/)[0]
        ?.trim() ?? "";
    const pluralLatParts = (word.pluralLat ?? "")
      .split(/[,;/]/)
      .map((p) => p.trim().toLowerCase())
      .filter((p) => p.length >= 2);
    const pluralSertoParts = (word.pluralSerto ?? "")
      .split(/[,;܆/،]/)
      .map((p) => p.replace(/[\u0730-\u074A\u0640]/g, "").trim())
      .filter((p) => p.length >= 2);

    const candidateConds = [];
    if (cleanLatSearch.length >= 2) {
      const latSearchPattern = `%${escapeLikePattern(cleanLatSearch)}%`;
      candidateConds.push(sql`lower(${sentences.suraytLat}) LIKE ${latSearchPattern} ESCAPE '\\'`);
    }
    if (cleanLatRaw.length >= 2 && cleanLatRaw !== cleanLatSearch) {
      const latRawPattern = `%${escapeLikePattern(cleanLatRaw)}%`;
      candidateConds.push(sql`lower(${sentences.suraytLat}) LIKE ${latRawPattern} ESCAPE '\\'`);
    }
    for (const pluralLat of pluralLatParts) {
      const pPattern = `%${escapeLikePattern(pluralLat)}%`;
      candidateConds.push(sql`lower(${sentences.suraytLat}) LIKE ${pPattern} ESCAPE '\\'`);
    }
    if (cleanSerto.length >= 2) {
      const sertoPattern = `%${escapeLikePattern(cleanSerto)}%`;
      candidateConds.push(
        sql`${sentences.suraytSertoUnvocalized} LIKE ${sertoPattern} ESCAPE '\\'`
      );
    }
    for (const pluralSerto of pluralSertoParts) {
      const psPattern = `%${escapeLikePattern(pluralSerto)}%`;
      candidateConds.push(sql`${sentences.suraytSertoUnvocalized} LIKE ${psPattern} ESCAPE '\\'`);
    }

    if (candidateConds.length === 0) {
      return [];
    }

    const matchCond = candidateConds.length === 1 ? candidateConds[0] : or(...candidateConds);
    const hasTranslationCond = sql`length(trim(coalesce(${sentences.translationNl}, ''))) > 0`;
    return this.db
      .select()
      .from(sentences)
      .where(and(hasTranslationCond, matchCond))
      .limit(limit)
      .all();
  }

  getWordsWithAudio(): WordRow[] {
    return this.db
      .select()
      .from(words)
      .where(sql`length(trim(coalesce(${words.audioUrl}, ''))) > 0`)
      .all();
  }
}
