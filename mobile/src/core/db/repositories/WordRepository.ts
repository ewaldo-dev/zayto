import { and, asc, desc, eq, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import {
  lessons,
  lessonWords,
  paradigmForms,
  paradigms,
  SentenceRow,
  sentences,
  srsCards,
  verbConjugations,
  WordRow,
  words,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";
import {
  activePathLessonCondition,
  hasLessonWordsMapping,
  queryExtraWordPool,
  wordSrsJoinCondition,
} from "./lessonWordQueries";
import { ACTIVE_LEARNED_WORD_WHERE, queryStrongWordMastery } from "./srsCardQueries";
import { isWordLearnedForCurriculum } from "./wordQualification";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { SENTENCE_BY_SILENT_WORD } from "../../../engine/wordSentenceAudio";
import type { MasteryStatus } from "../../../engine/srsMastery";
import { toLocalIsoDate } from "../../utils/localDate";

export type DictionaryLearningState = MasteryStatus;

export interface WordLessonRef {
  lessonId: string;
  titleNl: string | null;
  orderIndex: number;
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
  hasParadigms?: boolean;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

const WORD_OF_THE_DAY_MAX_SURAYT = 25;
const WORD_OF_THE_DAY_MAX_DUTCH = 35;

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

  /** Words without a single stored answer. Seeing an intro card is not an answer. */
  /** Every word that was answered at least once, the latest first. */
  getPractisedWords(): WordRow[] {
    return this.db
      .select({ word: words })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(and(eq(srsCards.itemType, "word"), isNotNull(srsCards.lastReviewedAt)))
      .orderBy(desc(srsCards.lastReviewedAt), asc(words.id))
      .all()
      .map((row) => row.word);
  }

  getUnansweredWordIds(wordIds: string[]): Set<string> {
    const answered = this.db
      .select({ id: srsCards.itemId })
      .from(srsCards)
      .where(
        and(
          eq(srsCards.itemType, "word"),
          inArray(srsCards.itemId, wordIds),
          isNotNull(srsCards.lastReviewedAt)
        )
      )
      .all();
    const answeredIds = new Set(answered.map((row) => row.id));
    return new Set(wordIds.filter((id) => !answeredIds.has(id)));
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

  getExtraPoolForLesson(
    excludeLessonId: string,
    phaseRange: { minOrder: number; maxOrder: number } | null,
    limit = 40
  ): WordRow[] {
    return queryExtraWordPool(this.db, { excludeLessonId, phaseRange, limit });
  }

  /**
   * Returns learned words from earlier active path lessons for spiral review, so words from
   * skipped chapters never show up unseen in a chapter exam.
   * Words that also belong to the current lesson (`maxOrderIndex`) are excluded
   * so current-lesson vocabulary is not previewed as review, while words that
   * recur in later or parked lessons remain eligible spiral review content.
   */
  getSpiralReviewWords(maxOrderIndex: number, limit = 3): WordRow[] {
    const currentLessonExclusion = sql`NOT EXISTS (
      SELECT 1 FROM lesson_words lw_current
      JOIN lessons l_current ON l_current.id = lw_current.lesson_id
      WHERE lw_current.word_id = ${words.id}
        AND l_current.order_index = ${maxOrderIndex}
    )`;
    const rawRows = hasLessonWordsMapping(this.db)
      ? this.db
          .select({ word: words })
          .from(lessonWords)
          .innerJoin(words, eq(words.id, lessonWords.wordId))
          .innerJoin(lessons, eq(lessons.id, lessonWords.lessonId))
          .innerJoin(srsCards, wordSrsJoinCondition())
          .where(
            and(
              ACTIVE_LEARNED_WORD_WHERE,
              activePathLessonCondition(),
              lt(lessons.orderIndex, maxOrderIndex),
              currentLessonExclusion
            )
          )
          .groupBy(words.id)
          .orderBy(
            sql`max(${srsCards.lapses}) desc`,
            asc(words.priorityTier),
            sql`max(${lessons.orderIndex}) desc`,
            asc(words.id)
          )
          .limit(limit)
          .all()
      : this.db
          .select({ word: words })
          .from(words)
          .innerJoin(lessons, eq(lessons.id, words.lessonId))
          .innerJoin(srsCards, wordSrsJoinCondition())
          .where(
            and(
              ACTIVE_LEARNED_WORD_WHERE,
              activePathLessonCondition(),
              lt(lessons.orderIndex, maxOrderIndex)
            )
          )
          .orderBy(
            sql`${srsCards.lapses} desc`,
            asc(words.priorityTier),
            desc(lessons.orderIndex),
            asc(words.id)
          )
          .limit(limit)
          .all();

    return rawRows.map((row) => row.word);
  }

  /** The sentence that lets the learner hear a word without a recording of its own. */
  getSentenceWithWord(wordId: string): SentenceRow | null {
    const sentenceId = SENTENCE_BY_SILENT_WORD[wordId];
    if (!sentenceId) return null;
    const row = this.db.select().from(sentences).where(eq(sentences.id, sentenceId)).get();
    return row && hasPlayableAudio(row) ? row : null;
  }

  /** One word per date, short enough for the compact card on Start. */
  getWordOfTheDay(date = new Date()): WordRow | null {
    const fitsCard = and(
      isNotNull(words.audioUrl),
      sql`length(${words.suraytLat}) <= ${WORD_OF_THE_DAY_MAX_SURAYT}`,
      sql`length(${words.translationNl}) <= ${WORD_OF_THE_DAY_MAX_DUTCH}`
    );
    const countRow = this.db
      .select({ total: sql<number>`count(*)` })
      .from(words)
      .where(fitsCard)
      .get();
    const total = Number(countRow?.total ?? 0);
    if (total <= 0) return null;
    const daySeed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    const offset = daySeed % total;
    return (
      this.db
        .select()
        .from(words)
        .where(fitsCard)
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
   *
   * Chapter badges come exclusively from `lesson_words` links to path lessons,
   * never from `words.lesson_id`: a word can keep a parked alphabet chapter as its
   * primary lesson while also belonging to a real path chapter.
   */
  getDictionaryCatalog(): DictionaryWordEntry[] {
    const conjRows = this.db
      .select({ wordId: verbConjugations.wordId })
      .from(verbConjugations)
      .all();
    const conjugatedIds = new Set(conjRows.map((r) => r.wordId));

    const paradigmLinkRows = this.db
      .select({
        wordId: paradigmForms.wordId,
        kind: paradigms.kind,
      })
      .from(paradigmForms)
      .innerJoin(paradigms, eq(paradigms.id, paradigmForms.paradigmId))
      .where(isNotNull(paradigmForms.wordId))
      .all();
    const paradigmWordIds = new Set<string>();
    for (const link of paradigmLinkRows) {
      if (!link.wordId) continue;
      paradigmWordIds.add(link.wordId);
      if (link.kind === "verb") {
        conjugatedIds.add(link.wordId);
      }
    }

    const lessonLinkRows = this.db
      .select({
        wordId: lessonWords.wordId,
        lessonId: lessonWords.lessonId,
        contextTranslationNl: lessonWords.contextTranslationNl,
        titleNl: lessons.titleNl,
        orderIndex: lessons.orderIndex,
      })
      .from(lessonWords)
      .innerJoin(lessons, eq(lessons.id, lessonWords.lessonId))
      .where(activePathLessonCondition())
      .orderBy(asc(lessons.orderIndex), asc(lessons.id))
      .all();

    const lessonsByWordId = new Map<string, WordLessonRef[]>();
    for (const link of lessonLinkRows) {
      const list = lessonsByWordId.get(link.wordId) ?? [];
      list.push({
        lessonId: link.lessonId,
        titleNl: link.titleNl ?? null,
        orderIndex: link.orderIndex,
        contextTranslationNl: link.contextTranslationNl ?? null,
      });
      lessonsByWordId.set(link.wordId, list);
    }

    const rows = this.db
      .select({
        word: words,
        status: srsCards.status,
        repetitions: srsCards.repetitions,
        meaningQualified: srsCards.meaningQualified,
      })
      .from(words)
      .leftJoin(srsCards, wordSrsJoinCondition())
      .orderBy(asc(words.suraytLat))
      .all();

    const strongMastery = queryStrongWordMastery(this.db, Date.now());
    return rows.map((row) => {
      const repetitions = row.repetitions ?? 0;
      const isLearned = isWordLearnedForCurriculum(repetitions, row.meaningQualified);
      let learningState: DictionaryLearningState = "new";
      if (isLearned) {
        learningState =
          strongMastery.get(row.word.id) ?? (row.status === "learning" ? "learning" : "review");
      }

      const linkedLessons = lessonsByWordId.get(row.word.id) ?? [];
      const primaryLesson = linkedLessons[0] ?? null;

      return {
        word: row.word,
        lessonTitleNl: primaryLesson?.titleNl ?? null,
        lessonOrderIndex: primaryLesson?.orderIndex ?? null,
        lessons: linkedLessons,
        learningState,
        repetitions,
        hasConjugations: conjugatedIds.has(row.word.id),
        hasParadigms: paradigmWordIds.has(row.word.id),
      };
    });
  }

  /**
   * Cheap aggregate fingerprint of word SRS state used to skip full dictionary
   * catalog rehydration on focus when nothing dictionary-relevant changed.
   */
  getDictionaryProgressSignature(): string {
    const row = this.db
      .select({
        count: sql<number>`count(*)`,
        repetitions: sql<number>`coalesce(sum(${srsCards.repetitions}), 0)`,
        meaningQualified: sql<number>`coalesce(sum(${srsCards.meaningQualified}), 0)`,
        lapses: sql<number>`coalesce(sum(${srsCards.lapses}), 0)`,
        learning: sql<number>`coalesce(sum(case when ${srsCards.status} = 'learning' then 1 else 0 end), 0)`,
        review: sql<number>`coalesce(sum(case when ${srsCards.status} = 'review' then 1 else 0 end), 0)`,
        lastReviewedAt: sql<number>`coalesce(max(${srsCards.lastReviewedAt}), 0)`,
      })
      .from(srsCards)
      .where(eq(srsCards.itemType, "word"))
      .get();

    return [
      row?.count ?? 0,
      row?.repetitions ?? 0,
      row?.meaningQualified ?? 0,
      row?.lapses ?? 0,
      row?.learning ?? 0,
      row?.review ?? 0,
      row?.lastReviewedAt ?? 0,
      // Mastery can expire overnight without a write.
      toLocalIsoDate(),
    ].join(":");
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
