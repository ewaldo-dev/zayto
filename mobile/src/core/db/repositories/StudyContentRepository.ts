import { asc, eq, like } from "drizzle-orm";
import {
  appMeta,
  cultureNotes,
  CultureNoteRow,
  grammarSections,
  GrammarSectionRow,
  lessonExercises,
  LessonExerciseRow,
  readingTexts,
  ReadingTextRow,
  studyMilestones,
  StudyMilestoneStatus,
  verbConjugations,
  VerbConjugationRow,
} from "../../../db/schema";
import { BaseRepository } from "./BaseRepository";

export interface ScriptLessonProgressEntry {
  status: StudyMilestoneStatus;
  bestScore: number;
}

export interface StudyTableCell {
  text: string;
  audios: string[];
  highlight?: string | null;
  imgs?: string[];
  colspan?: number;
  rowspan?: number;
  isHeader?: boolean;
}

export type GrammarBlockItem =
  | { kind: "paragraph"; text: string }
  | { kind: "table"; rows: StudyTableCell[][] };

export interface GrammarSubSection {
  id: string;
  title: string;
  sourceRef: string | null;
  paragraphs: string[];
  tables: StudyTableCell[][][];
  items: GrammarBlockItem[];
}

export interface GrammarBlocksData {
  paragraphs: string[];
  tables: StudyTableCell[][][];
  subSections: GrammarSubSection[];
}

export interface GrammarSectionItem {
  id: string;
  lessonId: string | null;
  sourceSection: string;
  orderIndex: number;
  titleNl: string;
  titleSuraytLat: string;
  titleSuraytSerto: string;
  summaryNl: string;
  blocks: GrammarBlocksData;
}

export interface CultureNoteItem {
  id: string;
  lessonId: string | null;
  sourceSection: string;
  category: string;
  titleNl: string;
  bodyNl: string;
  tables: StudyTableCell[][][];
  audioUrls: string[];
  images: string[];
}

export type ReadingScriptMode = "both" | "serto" | "latin";
export type ReadingViewMode = "paged" | "full";
export type ExerciseQuestionStatus = "understood" | "practice";

export interface ReadingPreferences {
  scriptMode: ReadingScriptMode;
  viewMode: ReadingViewMode;
  playbackRate: 0.75 | 1.0;
}

export interface ReadingParagraphItem {
  serto: string;
  sertoMarked?: string;
  latin: string;
  latinMarked: string;
  nl: string;
  sentencesNl?: string[];
  audioUrl: string | null;
  audioAltUrl: string | null;
  audioVerified: boolean;
}

export interface ReadingGlossaryItem {
  num: number;
  suraytLat: string;
  suraytSerto: string;
  translationNl: string;
}

export type ExerciseKind =
  | "open_question"
  | "sentence_transform"
  | "grammar_rows"
  | "text_rewrite"
  | "fill_in_blank";

export interface ExerciseAnswerField {
  labelNl: string;
  latin?: string;
  serto?: string;
  noteNl?: string;
}

export interface ExerciseSubPrompt {
  latin: string;
  serto: string;
}

export interface ExerciseRowItem {
  cells: string[];
  audioCandidates: string[];
  questionNl?: string;
  answerNl?: string;
  answerLat?: string;
  answerSerto?: string;
  answerFields?: ExerciseAnswerField[];
  backgroundNoteNl?: string;
  subPrompts?: ExerciseSubPrompt[];
  isExample?: boolean;
  exampleExplanationNl?: string;
  hintParagraphIndex?: number | null;
}

export interface LessonExerciseItem {
  id: string;
  lessonId: string | null;
  sourceSection: string;
  exerciseNumber: number;
  instructionNl: string;
  sectionKey?: string;
  sectionTitleNl?: string;
  layout?: "questions" | "table" | "grouped";
  exerciseKind?: ExerciseKind;
  taskLabelNl?: string;
  promptLat?: string;
  promptSerto?: string;
  grammarTerms?: string[];
  items: ExerciseRowItem[];
}

export interface ReadingTextItem {
  id: string;
  orderIndex: number;
  sourceSection: string;
  titleSuraytLat: string;
  titleSuraytSerto: string;
  titleNl: string;
  authorLat: string;
  authorSerto: string;
  paragraphs: ReadingParagraphItem[];
  commentaryNl: string;
  glossary: ReadingGlossaryItem[];
  exercises: LessonExerciseItem[];
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeTables(raw: unknown): StudyTableCell[][][] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(Array.isArray).map((table) =>
    table.filter(Array.isArray).map((row) =>
      row.map((cell) => {
        if (cell && typeof cell === "object") {
          const obj = cell as Record<string, unknown>;
          return {
            text: String(obj.text ?? ""),
            audios: Array.isArray(obj.audios) ? obj.audios.map(String) : [],
            highlight: typeof obj.highlight === "string" ? obj.highlight : null,
            imgs: Array.isArray(obj.imgs) ? obj.imgs.map(String) : [],
            colspan: typeof obj.colspan === "number" ? obj.colspan : 1,
            rowspan: typeof obj.rowspan === "number" ? obj.rowspan : 1,
            isHeader: Boolean(obj.is_header ?? obj.isHeader),
          };
        }
        return {
          text: String(cell ?? ""),
          audios: [],
          highlight: null,
          imgs: [],
          colspan: 1,
          rowspan: 1,
          isHeader: false,
        };
      })
    )
  );
}

function normalizeSubSectionItems(
  rawItems: unknown,
  fallbackParas: string[],
  fallbackTables: StudyTableCell[][][]
): GrammarBlockItem[] {
  if (Array.isArray(rawItems) && rawItems.length > 0) {
    const out: GrammarBlockItem[] = [];
    for (const item of rawItems) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      if (obj.kind === "paragraph" && typeof obj.text === "string" && obj.text.trim()) {
        out.push({ kind: "paragraph", text: obj.text });
      } else if (obj.kind === "table" && Array.isArray(obj.rows)) {
        const normalized = normalizeTables([obj.rows])[0];
        if (normalized && normalized.length > 0) {
          out.push({ kind: "table", rows: normalized });
        }
      }
    }
    if (out.length > 0) return out;
  }
  return [
    ...fallbackParas.map((text): GrammarBlockItem => ({ kind: "paragraph", text })),
    ...fallbackTables.map((rows): GrammarBlockItem => ({ kind: "table", rows })),
  ];
}

function normalizeSubSections(raw: unknown): GrammarSubSection[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry, idx) => {
      const paragraphs = Array.isArray(entry.paragraphs) ? entry.paragraphs.map(String) : [];
      const tables = normalizeTables(entry.tables);
      return {
        id: String(entry.id ?? `sub_${idx + 1}`),
        title: String(entry.title ?? ""),
        sourceRef:
          typeof entry.source_ref === "string"
            ? entry.source_ref
            : typeof entry.sourceRef === "string"
              ? entry.sourceRef
              : null,
        paragraphs,
        tables,
        items: normalizeSubSectionItems(entry.items, paragraphs, tables),
      };
    });
}

function normalizeAnswerFields(raw: unknown): ExerciseAnswerField[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: ExerciseAnswerField[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const labelNl = String(rec.label_nl ?? rec.labelNl ?? "").trim();
    const latin = typeof rec.latin === "string" ? rec.latin.trim() : undefined;
    const serto = typeof rec.serto === "string" ? rec.serto.trim() : undefined;
    const noteNl =
      typeof rec.note_nl === "string"
        ? rec.note_nl.trim()
        : typeof rec.noteNl === "string"
          ? rec.noteNl.trim()
          : undefined;
    if (labelNl || latin || serto || noteNl) {
      out.push({
        labelNl: labelNl || "Antwoord",
        ...(latin ? { latin } : {}),
        ...(serto ? { serto } : {}),
        ...(noteNl ? { noteNl } : {}),
      });
    }
  }
  return out.length > 0 ? out : undefined;
}

function normalizeSubPrompts(raw: unknown): ExerciseSubPrompt[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: ExerciseSubPrompt[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const latin = String(rec.latin ?? "").trim();
    const serto = String(rec.serto ?? "").trim();
    if (latin || serto) {
      out.push({ latin, serto });
    }
  }
  return out.length > 0 ? out : undefined;
}

function normalizeExerciseItems(raw: unknown): ExerciseRowItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry && typeof entry === "object")
    )
    .map((entry) => {
      const hintRaw = entry.hint_paragraph_index ?? entry.hintParagraphIndex;
      const hintIdx =
        typeof hintRaw === "number" && Number.isInteger(hintRaw) && hintRaw >= 0 ? hintRaw : null;
      const questionNl =
        typeof entry.question_nl === "string"
          ? entry.question_nl
          : typeof entry.questionNl === "string"
            ? entry.questionNl
            : undefined;
      const answerNl =
        typeof entry.answer_nl === "string"
          ? entry.answer_nl
          : typeof entry.answerNl === "string"
            ? entry.answerNl
            : undefined;
      const answerLat =
        typeof entry.answer_lat === "string"
          ? entry.answer_lat
          : typeof entry.answerLat === "string"
            ? entry.answerLat
            : undefined;
      const answerSerto =
        typeof entry.answer_serto === "string"
          ? entry.answer_serto
          : typeof entry.answerSerto === "string"
            ? entry.answerSerto
            : undefined;
      const backgroundNoteNl =
        typeof entry.background_note_nl === "string"
          ? entry.background_note_nl
          : typeof entry.backgroundNoteNl === "string"
            ? entry.backgroundNoteNl
            : undefined;
      const exampleExplanationNl =
        typeof entry.example_explanation_nl === "string"
          ? entry.example_explanation_nl
          : typeof entry.exampleExplanationNl === "string"
            ? entry.exampleExplanationNl
            : undefined;
      const answerFields = normalizeAnswerFields(entry.answer_fields ?? entry.answerFields);
      const subPrompts = normalizeSubPrompts(entry.sub_prompts ?? entry.subPrompts);
      const isExample = Boolean(entry.is_example ?? entry.isExample);

      return {
        cells: Array.isArray(entry.cells) ? entry.cells.map(String) : [],
        audioCandidates: Array.isArray(entry.audio_candidates)
          ? entry.audio_candidates.map(String)
          : Array.isArray(entry.audioCandidates)
            ? entry.audioCandidates.map(String)
            : [],
        ...(questionNl ? { questionNl } : {}),
        ...(answerNl ? { answerNl } : {}),
        ...(answerLat ? { answerLat } : {}),
        ...(answerSerto ? { answerSerto } : {}),
        ...(answerFields ? { answerFields } : {}),
        ...(backgroundNoteNl ? { backgroundNoteNl } : {}),
        ...(subPrompts ? { subPrompts } : {}),
        ...(isExample ? { isExample: true } : {}),
        ...(exampleExplanationNl ? { exampleExplanationNl } : {}),
        ...(hintIdx !== null ? { hintParagraphIndex: hintIdx } : {}),
      };
    });
}

function mapGrammarRow(row: GrammarSectionRow): GrammarSectionItem {
  const parsed = safeJsonParse<Record<string, unknown>>(row.blocksJson, {});
  return {
    id: row.id,
    lessonId: row.lessonId ?? null,
    sourceSection: row.sourceSection,
    orderIndex: row.orderIndex,
    titleNl: row.titleNl,
    titleSuraytLat: row.titleSuraytLat,
    titleSuraytSerto: row.titleSuraytSerto,
    summaryNl: row.summaryNl,
    blocks: {
      paragraphs: Array.isArray(parsed.paragraphs) ? parsed.paragraphs.map(String) : [],
      tables: normalizeTables(parsed.tables),
      subSections: normalizeSubSections(parsed.sub_sections ?? parsed.subSections),
    },
  };
}

function mapCultureRow(row: CultureNoteRow): CultureNoteItem {
  const parsedTables = safeJsonParse<unknown>(row.tablesJson, []);
  const parsedAudios = safeJsonParse<unknown>(row.audioUrlsJson, []);
  const parsedImages = safeJsonParse<unknown>(row.imagesJson, []);
  return {
    id: row.id,
    lessonId: row.lessonId ?? null,
    sourceSection: row.sourceSection,
    category: row.category,
    titleNl: row.titleNl,
    bodyNl: row.bodyNl,
    tables: normalizeTables(parsedTables),
    audioUrls: Array.isArray(parsedAudios) ? parsedAudios.map(String) : [],
    images: Array.isArray(parsedImages) ? parsedImages.map(String) : [],
  };
}

function mapExerciseRow(row: LessonExerciseRow): LessonExerciseItem {
  const parsedItems = safeJsonParse<unknown>(row.itemsJson, []);
  return {
    id: row.id,
    lessonId: row.lessonId ?? null,
    sourceSection: row.sourceSection,
    exerciseNumber: row.exerciseNumber,
    instructionNl: row.instructionNl,
    items: normalizeExerciseItems(parsedItems),
  };
}

function mapReadingRow(row: ReadingTextRow): ReadingTextItem {
  const rawParagraphs = safeJsonParse<unknown[]>(row.paragraphsJson, []);
  const paragraphs: ReadingParagraphItem[] = Array.isArray(rawParagraphs)
    ? rawParagraphs
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
        .map((p) => {
          const serto = String(p.serto ?? "");
          const latin = String(p.latin ?? "");
          const rawSentsNl = p.sentences_nl ?? p.sentencesNl;
          const sentencesNl = Array.isArray(rawSentsNl)
            ? rawSentsNl.map(String).filter((s) => s.trim().length > 0)
            : undefined;
          return {
            serto,
            sertoMarked: String(p.serto_marked ?? p.sertoMarked ?? serto),
            latin,
            latinMarked: String(p.latin_marked ?? p.latinMarked ?? latin),
            nl: String(p.nl ?? ""),
            ...(sentencesNl && sentencesNl.length > 0 ? { sentencesNl } : {}),
            audioUrl: typeof p.audio_url === "string" ? p.audio_url : null,
            audioAltUrl: typeof p.audio_alt_url === "string" ? p.audio_alt_url : null,
            audioVerified: Boolean(p.audio_verified),
          };
        })
    : [];

  const rawGlossary = safeJsonParse<unknown[]>(row.glossaryJson ?? "[]", []);
  const glossary: ReadingGlossaryItem[] = Array.isArray(rawGlossary)
    ? rawGlossary
        .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === "object"))
        .map((g) => ({
          num: Number(g.num ?? 0),
          suraytLat: String(g.surayt_lat ?? g.suraytLat ?? ""),
          suraytSerto: String(g.surayt_serto ?? g.suraytSerto ?? ""),
          translationNl: String(g.translation_nl ?? g.translationNl ?? ""),
        }))
        .filter((g) => Number.isFinite(g.num) && g.num > 0)
        .sort((a, b) => a.num - b.num)
    : [];

  const rawExercises = safeJsonParse<unknown[]>(row.exercisesJson, []);
  const VALID_KINDS = new Set<ExerciseKind>([
    "open_question",
    "sentence_transform",
    "grammar_rows",
    "text_rewrite",
    "fill_in_blank",
  ]);
  const exercises: LessonExerciseItem[] = Array.isArray(rawExercises)
    ? rawExercises
        .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === "object"))
        .map((ex, idx) => {
          const rawKind = ex.exercise_kind ?? ex.exerciseKind;
          const exerciseKind =
            typeof rawKind === "string" && VALID_KINDS.has(rawKind as ExerciseKind)
              ? (rawKind as ExerciseKind)
              : undefined;
          const layout =
            ex.layout === "grouped"
              ? "grouped"
              : ex.layout === "table"
                ? "table"
                : "questions";
          const rawTerms = ex.grammar_terms ?? ex.grammarTerms;
          const grammarTerms = Array.isArray(rawTerms)
            ? rawTerms.map(String).filter((t) => t.trim().length > 0)
            : undefined;
          const taskLabelNl =
            typeof ex.task_label_nl === "string"
              ? ex.task_label_nl
              : typeof ex.taskLabelNl === "string"
                ? ex.taskLabelNl
                : undefined;
          const promptLat =
            typeof ex.prompt_lat === "string"
              ? ex.prompt_lat
              : typeof ex.promptLat === "string"
                ? ex.promptLat
                : undefined;
          const promptSerto =
            typeof ex.prompt_serto === "string"
              ? ex.prompt_serto
              : typeof ex.promptSerto === "string"
                ? ex.promptSerto
                : undefined;

          return {
            id: String(ex.id ?? `${row.id}_ex_${idx + 1}`),
            lessonId: typeof ex.lesson_id === "string" ? ex.lesson_id : null,
            sourceSection: String(ex.source_section ?? row.sourceSection),
            exerciseNumber: Number(ex.exercise_number ?? idx + 1),
            instructionNl: String(ex.instruction_nl ?? `Oefening ${idx + 1}`),
            sectionKey: typeof ex.section_key === "string" ? ex.section_key : undefined,
            sectionTitleNl: typeof ex.section_title_nl === "string" ? ex.section_title_nl : undefined,
            layout,
            ...(exerciseKind ? { exerciseKind } : {}),
            ...(taskLabelNl ? { taskLabelNl } : {}),
            ...(promptLat ? { promptLat } : {}),
            ...(promptSerto ? { promptSerto } : {}),
            ...(grammarTerms && grammarTerms.length > 0 ? { grammarTerms } : {}),
            items: normalizeExerciseItems(ex.items),
          };
        })
    : [];

  return {
    id: row.id,
    orderIndex: row.orderIndex,
    sourceSection: row.sourceSection,
    titleSuraytLat: row.titleSuraytLat,
    titleSuraytSerto: row.titleSuraytSerto,
    titleNl: row.titleNl,
    authorLat: row.authorLat ?? "",
    authorSerto: row.authorSerto ?? "",
    paragraphs,
    commentaryNl: row.commentaryNl,
    glossary,
    exercises,
  };
}

/**
 * Drizzle ORM repository for Schema v2 study content: grammar sections, culture notes,
 * Qëryono reading texts, structured lesson exercises, and Surcofo verb conjugations.
 */
export class StudyContentRepository extends BaseRepository {
  public getGrammarByLessonId(lessonId: string): GrammarSectionItem[] {
    const rows = this.db
      .select()
      .from(grammarSections)
      .where(eq(grammarSections.lessonId, lessonId))
      .orderBy(asc(grammarSections.orderIndex))
      .all();
    return rows.map(mapGrammarRow);
  }

  public getAllGrammarSections(): GrammarSectionItem[] {
    const rows = this.db
      .select()
      .from(grammarSections)
      .orderBy(asc(grammarSections.sourceSection), asc(grammarSections.orderIndex))
      .all();
    return rows.map(mapGrammarRow);
  }

  public getSurcofoSections(): GrammarSectionItem[] {
    const rows = this.db
      .select()
      .from(grammarSections)
      .where(like(grammarSections.sourceSection, "4.%"))
      .all();
    const parseMinor = (sec: string): number => {
      const parts = sec.split(".");
      const n = Number.parseInt(parts[1] ?? "0", 10);
      return Number.isFinite(n) ? n : 999;
    };
    return rows
      .map(mapGrammarRow)
      .sort((a, b) => parseMinor(a.sourceSection) - parseMinor(b.sourceSection));
  }

  public getGrammarSectionById(id: string): GrammarSectionItem | null {
    const row = this.db.select().from(grammarSections).where(eq(grammarSections.id, id)).get();
    return row ? mapGrammarRow(row) : null;
  }

  public getCultureByLessonId(lessonId: string): CultureNoteItem[] {
    const rows = this.db
      .select()
      .from(cultureNotes)
      .where(eq(cultureNotes.lessonId, lessonId))
      .orderBy(asc(cultureNotes.sourceSection))
      .all();
    return rows.map(mapCultureRow);
  }

  public getAllCultureNotes(): CultureNoteItem[] {
    const rows = this.db.select().from(cultureNotes).orderBy(asc(cultureNotes.sourceSection)).all();
    return rows.map(mapCultureRow);
  }

  public getAllReadingTexts(): ReadingTextItem[] {
    const rows = this.db.select().from(readingTexts).orderBy(asc(readingTexts.orderIndex)).all();
    return rows.map(mapReadingRow);
  }

  public getReadingTextById(id: string): ReadingTextItem | null {
    const row = this.db.select().from(readingTexts).where(eq(readingTexts.id, id)).get();
    return row ? mapReadingRow(row) : null;
  }

  public getExercisesByLessonId(lessonId: string): LessonExerciseItem[] {
    const rows = this.db
      .select()
      .from(lessonExercises)
      .where(eq(lessonExercises.lessonId, lessonId))
      .orderBy(asc(lessonExercises.sourceSection), asc(lessonExercises.exerciseNumber))
      .all();
    return rows.map(mapExerciseRow);
  }

  public getVerbConjugationsByWordId(wordId: string): VerbConjugationRow[] {
    return this.db
      .select()
      .from(verbConjugations)
      .where(eq(verbConjugations.wordId, wordId))
      .orderBy(asc(verbConjugations.id))
      .all();
  }

  public getWordIdsWithConjugations(): Set<string> {
    const rows = this.db.select({ wordId: verbConjugations.wordId }).from(verbConjugations).all();
    return new Set(rows.map((r) => r.wordId));
  }

  public recordAlphabetQuizScore(scorePct: number): number {
    const clamped = Math.max(0, Math.min(100, Math.round(scorePct)));
    const existing = this.db
      .select()
      .from(studyMilestones)
      .where(eq(studyMilestones.key, "alphabet_quiz"))
      .get();
    const nextBest = Math.max(existing?.bestScore ?? 0, clamped);
    const nowMs = Date.now();
    this.db
      .insert(studyMilestones)
      .values({
        key: "alphabet_quiz",
        status: "completed",
        bestScore: nextBest,
        completedAt: nowMs,
      })
      .onConflictDoUpdate({
        target: studyMilestones.key,
        set: {
          status: "completed",
          bestScore: nextBest,
          completedAt: nowMs,
        },
      })
      .run();
    return nextBest;
  }

  public getAlphabetQuizBestScore(): number | null {
    const row = this.db
      .select({ bestScore: studyMilestones.bestScore })
      .from(studyMilestones)
      .where(eq(studyMilestones.key, "alphabet_quiz"))
      .get();
    return row?.bestScore ?? null;
  }

  public toggleReadingCompleted(readingId: string): boolean {
    const key = `reading_${readingId}`;
    const existing = this.db
      .select()
      .from(studyMilestones)
      .where(eq(studyMilestones.key, key))
      .get();
    if (existing) {
      this.db.delete(studyMilestones).where(eq(studyMilestones.key, key)).run();
      return false;
    }
    this.db
      .insert(studyMilestones)
      .values({
        key,
        status: "completed",
        bestScore: 100,
        completedAt: Date.now(),
      })
      .run();
    return true;
  }

  public getCompletedReadingIds(): Set<string> {
    const rows = this.db
      .select({ key: studyMilestones.key })
      .from(studyMilestones)
      .where(like(studyMilestones.key, "reading_%"))
      .all();
    return new Set(rows.map((r) => r.key.replace(/^reading_/, "")));
  }

  public getReadingBookmark(readingId: string): number {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, `reading_bookmark:${readingId}`))
      .get();
    const parsed = row ? Number.parseInt(row.value, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  public setReadingBookmark(readingId: string, paragraphIndex: number): void {
    const safeIdx = Math.max(0, Math.floor(paragraphIndex));
    const key = `reading_bookmark:${readingId}`;
    this.db
      .insert(appMeta)
      .values({ key, value: String(safeIdx) })
      .onConflictDoUpdate({ target: appMeta.key, set: { value: String(safeIdx) } })
      .run();
  }

  public getAllReadingBookmarks(): Record<string, number> {
    const rows = this.db
      .select({ key: appMeta.key, value: appMeta.value })
      .from(appMeta)
      .where(like(appMeta.key, "reading_bookmark:%"))
      .all();
    const out: Record<string, number> = {};
    for (const row of rows) {
      const id = row.key.replace(/^reading_bookmark:/, "");
      const parsed = Number.parseInt(row.value, 10);
      if (id && Number.isFinite(parsed) && parsed >= 0) {
        out[id] = parsed;
      }
    }
    return out;
  }

  public getReadingPreferences(): ReadingPreferences {
    const defaults: ReadingPreferences = {
      scriptMode: "both",
      viewMode: "paged",
      playbackRate: 1.0,
    };
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, "reading_preferences"))
      .get();
    if (!row) return defaults;
    const parsed = safeJsonParse<Partial<ReadingPreferences>>(row.value, {});
    return {
      scriptMode:
        parsed.scriptMode === "serto" || parsed.scriptMode === "latin" || parsed.scriptMode === "both"
          ? parsed.scriptMode
          : defaults.scriptMode,
      viewMode:
        parsed.viewMode === "paged" || parsed.viewMode === "full"
          ? parsed.viewMode
          : defaults.viewMode,
      playbackRate: parsed.playbackRate === 0.75 ? 0.75 : 1.0,
    };
  }

  public setReadingPreferences(next: Partial<ReadingPreferences>): ReadingPreferences {
    const merged: ReadingPreferences = {
      ...this.getReadingPreferences(),
      ...next,
    };
    this.db
      .insert(appMeta)
      .values({ key: "reading_preferences", value: JSON.stringify(merged) })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: JSON.stringify(merged) },
      })
      .run();
    return merged;
  }

  public getExerciseProgress(readingId: string): Record<string, ExerciseQuestionStatus> {
    const row = this.db
      .select({ value: appMeta.value })
      .from(appMeta)
      .where(eq(appMeta.key, `reading_ex_progress:${readingId}`))
      .get();
    if (!row) return {};
    const parsed = safeJsonParse<Record<string, unknown>>(row.value, {});
    const out: Record<string, ExerciseQuestionStatus> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === "understood" || v === "practice") {
        out[k] = v;
      }
    }
    return out;
  }

  public setExerciseQuestionStatus(
    readingId: string,
    questionKey: string,
    status: ExerciseQuestionStatus | null
  ): Record<string, ExerciseQuestionStatus> {
    const current = this.getExerciseProgress(readingId);
    if (status === null) {
      delete current[questionKey];
    } else {
      current[questionKey] = status;
    }
    const key = `reading_ex_progress:${readingId}`;
    this.db
      .insert(appMeta)
      .values({ key, value: JSON.stringify(current) })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: JSON.stringify(current) },
      })
      .run();
    return current;
  }

  public recordScriptLessonCompletion(
    lessonId: string,
    scorePct: number,
    passThresholdPct = 80
  ): { passed: boolean; bestScore: number } {
    const key = `script_lesson_${lessonId}`;
    const clamped = Math.max(0, Math.min(100, Math.round(scorePct)));
    const existing = this.db
      .select()
      .from(studyMilestones)
      .where(eq(studyMilestones.key, key))
      .get();

    const nextBest = Math.max(existing?.bestScore ?? 0, clamped);
    const alreadyCompleted = existing?.status === "completed";
    const passed = alreadyCompleted || clamped >= passThresholdPct;
    const nextStatus: StudyMilestoneStatus = passed ? "completed" : "in_progress";
    const nowMs = Date.now();

    this.db
      .insert(studyMilestones)
      .values({
        key,
        status: nextStatus,
        bestScore: nextBest,
        completedAt: nowMs,
      })
      .onConflictDoUpdate({
        target: studyMilestones.key,
        set: {
          status: nextStatus,
          bestScore: nextBest,
          completedAt: nowMs,
        },
      })
      .run();

    return { passed, bestScore: nextBest };
  }

  public getScriptLessonProgress(): Record<string, ScriptLessonProgressEntry> {
    const rows = this.db
      .select({
        key: studyMilestones.key,
        status: studyMilestones.status,
        bestScore: studyMilestones.bestScore,
      })
      .from(studyMilestones)
      .where(like(studyMilestones.key, "script_lesson_%"))
      .all();

    const result: Record<string, ScriptLessonProgressEntry> = {};
    for (const row of rows) {
      const lessonId = row.key.replace(/^script_lesson_/, "");
      result[lessonId] = {
        status: row.status,
        bestScore: row.bestScore ?? 0,
      };
    }
    return result;
  }

  public isScriptPhaseSkipped(): boolean {
    const row = this.db
      .select({ key: studyMilestones.key })
      .from(studyMilestones)
      .where(eq(studyMilestones.key, "script_phase_skipped"))
      .get();
    return Boolean(row);
  }

  public setScriptPhaseSkipped(skipped: boolean): void {
    const key = "script_phase_skipped";
    if (!skipped) {
      this.db.delete(studyMilestones).where(eq(studyMilestones.key, key)).run();
      return;
    }
    const nowMs = Date.now();
    this.db
      .insert(studyMilestones)
      .values({
        key,
        status: "completed",
        bestScore: 100,
        completedAt: nowMs,
      })
      .onConflictDoUpdate({
        target: studyMilestones.key,
        set: {
          status: "completed",
          completedAt: nowMs,
        },
      })
      .run();
  }
}
