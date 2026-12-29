import { and, asc, eq, gte, inArray, like, ne, notInArray, sql } from "drizzle-orm";
import {
  dailyActivity,
  SentenceKind,
  SentenceRow,
  sentences,
  sentenceWords,
  srsCards,
  studyMilestones,
  words,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

const EXCLUDED_STORY_KINDS: readonly SentenceKind[] = [
  "title_audio",
  "instruction",
  "fragment",
  "empty_translation",
];

const CHAPTER_STORY_MILESTONE_PREFIX = "chapter_story_";

export interface StoryWordGloss {
  wordId: string;
  suraytLat: string;
  suraytSerto: string;
  suraytSertoUnvocalized: string;
  translationNl: string;
  partOfSpeech: string;
  audioUrl: string | null;
  audioAltUrl: string | null;
  lessonId: string | null;
  priorityTier: number;
}

export interface StoryTokenGlossEntry {
  tokenNorm: string;
  isCore: boolean;
  linkedWordIds: string[];
  primaryGloss: StoryWordGloss | null;
}

export interface ChapterStoryProgress {
  storyId: string;
  bestScore: number;
  completedAt: number;
}

export interface StoryCompletionResult {
  isFirstCompletion: boolean;
  bestScore: number;
  awardedXp: number;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function compareGlossPriority(
  a: StoryWordGloss,
  b: StoryWordGloss,
  familyLessonPrefix: string
): number {
  const aInFamily = a.lessonId?.startsWith(familyLessonPrefix) ? 0 : 1;
  const bInFamily = b.lessonId?.startsWith(familyLessonPrefix) ? 0 : 1;
  if (aInFamily !== bInFamily) return aInFamily - bInFamily;
  if (a.priorityTier !== b.priorityTier) return a.priorityTier - b.priorityTier;
  return a.wordId.localeCompare(b.wordId);
}

/**
 * Drizzle ORM repository for Phase 3 Chapter Stories (Verhaalmodus).
 * Queries textbook narrative stories by `source_section` in stable `source_order`,
 * resolves deterministic word glosses, and records idempotent completion + one-time XP.
 */
export class ChapterStoryRepository extends BaseRepository {
  public getStorySentencesBySection(sourceSection: string): SentenceRow[] {
    if (!sourceSection) return [];
    return this.db
      .select()
      .from(sentences)
      .where(
        and(
          eq(sentences.sourceSection, sourceSection),
          notInArray(sentences.sentenceKind, [...EXCLUDED_STORY_KINDS])
        )
      )
      .orderBy(asc(sentences.sourceOrder), asc(sentences.id))
      .all();
  }

  public getStoryWordLookup(
    sentenceIds: readonly string[],
    familyLessonPrefix: string
  ): Record<string, StoryTokenGlossEntry[]> {
    if (sentenceIds.length === 0) return {};

    const rows = [];
    for (let i = 0; i < sentenceIds.length; i += 400) {
      const chunk = sentenceIds.slice(i, i + 400);
      rows.push(
        ...this.db
          .select({
            sentenceId: sentenceWords.sentenceId,
            tokenNorm: sentenceWords.tokenNorm,
            isCore: sentenceWords.isCore,
            wordId: sentenceWords.wordId,
            suraytLat: words.suraytLat,
            suraytSerto: words.suraytSerto,
            suraytSertoUnvocalized: words.suraytSertoUnvocalized,
            translationNl: words.translationNl,
            partOfSpeech: words.partOfSpeech,
            audioUrl: words.audioUrl,
            audioAltUrl: words.audioAltUrl,
            lessonId: words.lessonId,
            priorityTier: words.priorityTier,
          })
          .from(sentenceWords)
          .leftJoin(words, eq(words.id, sentenceWords.wordId))
          .where(inArray(sentenceWords.sentenceId, chunk))
          .all()
      );
    }

    const grouped = new Map<
      string,
      Map<string, { isCore: boolean; linkedWordIds: Set<string>; candidates: StoryWordGloss[] }>
    >();

    for (const r of rows) {
      let tokenMap = grouped.get(r.sentenceId);
      if (!tokenMap) {
        tokenMap = new Map();
        grouped.set(r.sentenceId, tokenMap);
      }
      let bucket = tokenMap.get(r.tokenNorm);
      if (!bucket) {
        bucket = { isCore: false, linkedWordIds: new Set(), candidates: [] };
        tokenMap.set(r.tokenNorm, bucket);
      }
      if (r.isCore === 1) {
        bucket.isCore = true;
      }
      if (r.wordId && r.suraytLat !== null && r.translationNl !== null) {
        bucket.linkedWordIds.add(r.wordId);
        bucket.candidates.push({
          wordId: r.wordId,
          suraytLat: r.suraytLat,
          suraytSerto: r.suraytSerto ?? "",
          suraytSertoUnvocalized: r.suraytSertoUnvocalized ?? "",
          translationNl: r.translationNl,
          partOfSpeech: r.partOfSpeech ?? "",
          audioUrl: r.audioUrl,
          audioAltUrl: r.audioAltUrl,
          lessonId: r.lessonId,
          priorityTier: r.priorityTier ?? 2,
        });
      }
    }

    const result: Record<string, StoryTokenGlossEntry[]> = {};
    for (const [sentenceId, tokenMap] of grouped.entries()) {
      const entries: StoryTokenGlossEntry[] = [];
      for (const [tokenNorm, bucket] of tokenMap.entries()) {
        const sorted = [...bucket.candidates].sort((a, b) =>
          compareGlossPriority(a, b, familyLessonPrefix)
        );
        entries.push({
          tokenNorm,
          isCore: bucket.isCore,
          linkedWordIds: Array.from(bucket.linkedWordIds).sort(),
          primaryGloss: sorted[0] ?? null,
        });
      }
      result[sentenceId] = entries;
    }

    return result;
  }

  public getKnownWordIds(): Set<string> {
    const rows = this.db
      .select({ wordId: srsCards.itemId })
      .from(srsCards)
      .innerJoin(words, eq(words.id, srsCards.itemId))
      .where(
        and(
          eq(srsCards.itemType, "word"),
          eq(srsCards.meaningQualified, 1),
          gte(srsCards.repetitions, 1),
          ne(words.priorityTier, 3)
        )
      )
      .all();
    return new Set(rows.map((r) => r.wordId));
  }

  public isStoryCompleted(storyId: string): boolean {
    if (!storyId) return false;
    const key = `${CHAPTER_STORY_MILESTONE_PREFIX}${storyId}`;
    const row = this.db
      .select({ status: studyMilestones.status })
      .from(studyMilestones)
      .where(eq(studyMilestones.key, key))
      .get();
    return row?.status === "completed";
  }

  public getCompletedStories(): Record<string, ChapterStoryProgress> {
    const rows = this.db
      .select({
        key: studyMilestones.key,
        bestScore: studyMilestones.bestScore,
        completedAt: studyMilestones.completedAt,
      })
      .from(studyMilestones)
      .where(
        and(
          like(studyMilestones.key, `${CHAPTER_STORY_MILESTONE_PREFIX}%`),
          eq(studyMilestones.status, "completed")
        )
      )
      .all();

    const out: Record<string, ChapterStoryProgress> = {};
    for (const row of rows) {
      if (!row.key.startsWith(CHAPTER_STORY_MILESTONE_PREFIX)) continue;
      const storyId = row.key.slice(CHAPTER_STORY_MILESTONE_PREFIX.length);
      if (!storyId) continue;
      out[storyId] = {
        storyId,
        bestScore: row.bestScore ?? 100,
        completedAt: row.completedAt,
      };
    }
    return out;
  }

  public recordStoryCompletionWithXp(
    storyId: string,
    scorePct: number,
    firstCompletionXp = 25,
    todayIso = getTodayIsoDate()
  ): StoryCompletionResult {
    const trimmedStoryId = storyId.trim();
    if (!trimmedStoryId) {
      throw new Error("storyId must be a non-empty string.");
    }
    const clampedScore = Math.max(0, Math.min(100, Math.round(scorePct)));
    const key = `${CHAPTER_STORY_MILESTONE_PREFIX}${trimmedStoryId}`;
    const nowMs = Date.now();

    return this.db.transaction((tx) => {
      const existing = tx
        .select({
          status: studyMilestones.status,
          bestScore: studyMilestones.bestScore,
        })
        .from(studyMilestones)
        .where(eq(studyMilestones.key, key))
        .get();

      const isFirstCompletion = existing?.status !== "completed";
      const bestScore = Math.max(existing?.bestScore ?? 0, clampedScore);

      tx.insert(studyMilestones)
        .values({
          key,
          status: "completed",
          bestScore,
          completedAt: nowMs,
        })
        .onConflictDoUpdate({
          target: studyMilestones.key,
          set: {
            status: "completed",
            bestScore,
            completedAt: nowMs,
          },
        })
        .run();

      const awardedXp = isFirstCompletion && firstCompletionXp > 0 ? firstCompletionXp : 0;
      if (awardedXp > 0) {
        tx.insert(dailyActivity)
          .values({
            dateIso: todayIso,
            studySeconds: 60,
            reviewsCompleted: 0,
            lessonsCompleted: 0,
            xpEarned: awardedXp,
          })
          .onConflictDoUpdate({
            target: dailyActivity.dateIso,
            set: {
              studySeconds: sql`${dailyActivity.studySeconds} + 60`,
              xpEarned: sql`${dailyActivity.xpEarned} + ${awardedXp}`,
            },
          })
          .run();
      }

      return { isFirstCompletion, bestScore, awardedXp };
    });
  }
}
