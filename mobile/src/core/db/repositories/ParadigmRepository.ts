import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import {
  ParadigmFormRow,
  paradigmForms,
  ParadigmRow,
  paradigms,
  SentenceRow,
  sentences,
  words,
} from "../../../db/schema";
import { BaseRepository, SuraytDrizzleDb } from "./BaseRepository";

export interface ParadigmFormEntry extends ParadigmFormRow {
  audioUrl: string | null;
  audioAltUrl: string | null;
}

export interface ParadigmEntry {
  paradigm: ParadigmRow;
  forms: ParadigmFormEntry[];
}

export interface ParadigmGroup {
  id: string;
  initialParadigmId: string;
  initialPerson?: string | null;
  paradigms: ParadigmEntry[];
}

/**
 * Drizzle repository for reviewed paradigms (`paradigms` and `paradigm_forms`),
 * audio links to `words`, and cached translated audio sentences for paradigm examples.
 */
export class ParadigmRepository extends BaseRepository {
  private cachedParadigmsDb: SuraytDrizzleDb | null = null;
  private cachedParadigms: ParadigmEntry[] | null = null;
  private cachedSentencesDb: SuraytDrizzleDb | null = null;
  private cachedSentences: SentenceRow[] | null = null;

  /** Clears cached paradigms and sentences (for tests and DB resets). */
  clearCache(): void {
    this.cachedParadigmsDb = null;
    this.cachedParadigms = null;
    this.cachedSentencesDb = null;
    this.cachedSentences = null;
  }

  hasParadigms(): boolean {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(paradigms)
      .get();
    return (row?.count ?? 0) > 0;
  }

  getAllParadigmsWithForms(): ParadigmEntry[] {
    const currentDb = this.db;
    if (this.cachedParadigms && this.cachedParadigmsDb === currentDb) {
      return this.cachedParadigms;
    }

    const paradigmRows = currentDb
      .select()
      .from(paradigms)
      .orderBy(asc(paradigms.orderIndex))
      .all();
    if (paradigmRows.length === 0) {
      this.cachedParadigmsDb = currentDb;
      this.cachedParadigms = [];
      return this.cachedParadigms;
    }

    const formRows = currentDb
      .select({
        form: paradigmForms,
        audioUrl: words.audioUrl,
        audioAltUrl: words.audioAltUrl,
      })
      .from(paradigmForms)
      .leftJoin(words, eq(paradigmForms.wordId, words.id))
      .orderBy(asc(paradigmForms.paradigmId), asc(paradigmForms.orderIndex))
      .all();

    const formsByParadigm = new Map<string, ParadigmFormEntry[]>();
    for (const row of formRows) {
      const list = formsByParadigm.get(row.form.paradigmId) ?? [];
      list.push({
        ...row.form,
        audioUrl: row.audioUrl ?? null,
        audioAltUrl: row.audioAltUrl ?? null,
      });
      formsByParadigm.set(row.form.paradigmId, list);
    }

    const entries = paradigmRows.map((paradigm) => ({
      paradigm,
      forms: formsByParadigm.get(paradigm.id) ?? [],
    }));
    this.cachedParadigmsDb = currentDb;
    this.cachedParadigms = entries;
    return entries;
  }

  getParadigmGroupByWordId(wordId: string): ParadigmGroup | null {
    const linked = this.db
      .select({
        paradigmId: paradigmForms.paradigmId,
        person: paradigmForms.person,
      })
      .from(paradigmForms)
      .innerJoin(paradigms, eq(paradigms.id, paradigmForms.paradigmId))
      .where(eq(paradigmForms.wordId, wordId))
      .orderBy(asc(paradigms.orderIndex))
      .get();

    if (!linked) return null;
    const group = this.getParadigmGroupById(linked.paradigmId);
    if (!group) return null;
    return { ...group, initialPerson: linked.person };
  }

  getParadigmForm(paradigmId: string, person: string): ParadigmFormEntry | null {
    const row = this.db
      .select({
        form: paradigmForms,
        audioUrl: words.audioUrl,
        audioAltUrl: words.audioAltUrl,
      })
      .from(paradigmForms)
      .leftJoin(words, eq(paradigmForms.wordId, words.id))
      .where(and(eq(paradigmForms.paradigmId, paradigmId), eq(paradigmForms.person, person)))
      .get();

    if (!row) return null;
    return {
      ...row.form,
      audioUrl: row.audioUrl ?? null,
      audioAltUrl: row.audioAltUrl ?? null,
    };
  }

  getParadigmGroupById(paradigmId: string): ParadigmGroup | null {
    const target = this.db.select().from(paradigms).where(eq(paradigms.id, paradigmId)).get();
    if (!target) return null;

    let siblingParadigms: ParadigmRow[];
    if (target.kind === "verb" && target.root && target.stem) {
      siblingParadigms = this.db
        .select()
        .from(paradigms)
        .where(
          and(
            eq(paradigms.kind, "verb"),
            eq(paradigms.root, target.root),
            eq(paradigms.stem, target.stem)
          )
        )
        .orderBy(asc(paradigms.orderIndex))
        .all();
    } else {
      siblingParadigms = [target];
    }

    const siblingIds = siblingParadigms.map((p) => p.id);
    const allFormRows = this.db
      .select({
        form: paradigmForms,
        audioUrl: words.audioUrl,
        audioAltUrl: words.audioAltUrl,
      })
      .from(paradigmForms)
      .leftJoin(words, eq(paradigmForms.wordId, words.id))
      .where(inArray(paradigmForms.paradigmId, siblingIds))
      .orderBy(asc(paradigmForms.paradigmId), asc(paradigmForms.orderIndex))
      .all();

    const formsByParadigm = new Map<string, ParadigmFormEntry[]>();
    for (const row of allFormRows) {
      const list = formsByParadigm.get(row.form.paradigmId) ?? [];
      list.push({
        ...row.form,
        audioUrl: row.audioUrl ?? null,
        audioAltUrl: row.audioAltUrl ?? null,
      });
      formsByParadigm.set(row.form.paradigmId, list);
    }

    const entries: ParadigmEntry[] = siblingParadigms.map((paradigm) => ({
      paradigm,
      forms: formsByParadigm.get(paradigm.id) ?? [],
    }));

    const groupId =
      target.kind === "verb" && target.root && target.stem
        ? `verb_${target.root}_${target.stem}`
        : target.id;

    return {
      id: groupId,
      initialParadigmId: target.id,
      paradigms: entries,
    };
  }

  /**
   * Loads all translated sentences with playable audio in one query and caches
   * them bound to the active Drizzle DB instance.
   */
  getTranslatedAudioSentences(): SentenceRow[] {
    const currentDb = this.db;
    if (this.cachedSentences && this.cachedSentencesDb === currentDb) {
      return this.cachedSentences;
    }

    const rows = currentDb
      .select()
      .from(sentences)
      .where(
        and(
          sql`length(trim(coalesce(${sentences.translationNl}, ''))) > 0`,
          or(
            sql`length(trim(coalesce(${sentences.audioUrl}, ''))) > 0`,
            sql`length(trim(coalesce(${sentences.audioAltUrl}, ''))) > 0`
          )
        )
      )
      .orderBy(asc(sentences.id))
      .all();

    this.cachedSentencesDb = currentDb;
    this.cachedSentences = rows;
    return rows;
  }
}
