import type { ExamLevel } from "../core/config/examLevelOptions";
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  primaryKey,
  unique,
} from "drizzle-orm/sqlite-core";

export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey().notNull(),
  value: text("value").notNull(),
});

export const lessons = sqliteTable("lessons", {
  id: text("id").primaryKey().notNull(),
  slug: text("slug").notNull().unique(),
  titleNl: text("title_nl").notNull(),
  titleSuraytLat: text("title_surayt_lat").notNull(),
  titleSuraytSerto: text("title_surayt_serto").notNull(),
  locationTheme: text("location_theme").notNull(),
  orderIndex: integer("order_index").notNull(),
  coursePart: integer("course_part").notNull().default(1),
  sourceSection: text("source_section").notNull().default(""),
  descriptionNl: text("description_nl").notNull(),
});

export const words = sqliteTable(
  "words",
  {
    id: text("id").primaryKey().notNull(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    sourceSection: text("source_section"),
    suraytLat: text("surayt_lat").notNull(),
    suraytLatSearch: text("surayt_lat_search").notNull(),
    suraytSerto: text("surayt_serto").notNull(),
    suraytSertoUnvocalized: text("surayt_serto_unvocalized").notNull(),
    rootRadicals: text("root_radicals"),
    partOfSpeech: text("part_of_speech").notNull(),
    gender: text("gender"),
    pluralLat: text("plural_lat"),
    pluralSerto: text("plural_serto"),
    translationNl: text("translation_nl").notNull(),
    translationEn: text("translation_en").notNull(),
    translationDe: text("translation_de").notNull(),
    audioUrl: text("audio_url"),
    audioAltUrl: text("audio_alt_url"),
    audioVerified: integer("audio_verified").notNull().default(0),
    audioLocal: text("audio_local"),
    category: text("category").notNull().default("alledaags"),
    priorityTier: integer("priority_tier").notNull().default(2),
  },
  (table) => ({
    latSearchIdx: index("idx_words_lat_search").on(table.suraytLatSearch),
    sertoUnvocIdx: index("idx_words_serto_unvoc").on(table.suraytSertoUnvocalized),
    rootIdx: index("idx_words_root").on(table.rootRadicals),
    categoryIdx: index("idx_words_category").on(table.category),
    lessonIdx: index("idx_words_lesson").on(table.lessonId),
  })
);

export const lessonWords = sqliteTable(
  "lesson_words",
  {
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    wordId: text("word_id")
      .notNull()
      .references(() => words.id, { onDelete: "cascade" }),
    sourceSection: text("source_section"),
    contextTranslationNl: text("context_translation_nl"),
    orderIndex: integer("order_index").notNull().default(1000),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.lessonId, table.wordId] }),
    lessonIdx: index("idx_lesson_words_lesson").on(table.lessonId),
    wordIdx: index("idx_lesson_words_word").on(table.wordId),
  })
);

export const verbConjugations = sqliteTable(
  "verb_conjugations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    wordId: text("word_id")
      .notNull()
      .references(() => words.id, { onDelete: "cascade" }),
    tense: text("tense").notNull(),
    person: text("person").notNull(),
    suraytLat: text("surayt_lat").notNull(),
    suraytSerto: text("surayt_serto").notNull(),
  },
  (table) => ({
    wordIdIdx: index("idx_conj_word_id").on(table.wordId),
    conjUnique: unique("idx_conj_unique").on(table.wordId, table.tense, table.person),
  })
);

export type ParadigmKind = "verb" | "fixed" | "color" | "adjective" | "person" | "animal";

/** One complete table of forms, such as a verb tense. Root, stem and tense: verbs only. */
export const paradigms = sqliteTable("paradigms", {
  id: text("id").primaryKey().notNull(),
  kind: text("kind").$type<ParadigmKind>().notNull(),
  nameNl: text("name_nl").notNull(),
  root: text("root"),
  stem: text("stem"),
  tense: text("tense").$type<"present" | "past">(),
  noteNl: text("note_nl"),
  orderIndex: integer("order_index").notNull().unique(),
});

export const paradigmForms = sqliteTable(
  "paradigm_forms",
  {
    paradigmId: text("paradigm_id")
      .notNull()
      .references(() => paradigms.id, { onDelete: "cascade" }),
    person: text("person").notNull(),
    suraytLat: text("surayt_lat").notNull(),
    suraytSerto: text("surayt_serto").notNull(),
    translationNl: text("translation_nl").notNull(),
    /** "learner": reviewed by a learner of Surayt. "source": taken from the course. */
    origin: text("origin").$type<"source" | "learner">().notNull(),
    /** The word card with the same form and meaning, if there is one. */
    wordId: text("word_id").references(() => words.id, { onDelete: "set null" }),
    orderIndex: integer("order_index").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.paradigmId, table.person] }),
    orderUnique: unique().on(table.paradigmId, table.orderIndex),
    wordIdIdx: index("idx_paradigm_forms_word_id").on(table.wordId),
  })
);

/** The paradigms that belong to a chapter, as extra practice (ADR-029). */
export const lessonParadigms = sqliteTable(
  "lesson_paradigms",
  {
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    paradigmId: text("paradigm_id")
      .notNull()
      .references(() => paradigms.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
  },
  (table) => ({ pk: primaryKey({ columns: [table.lessonId, table.paradigmId] }) })
);

export type SentenceKind =
  | "conversation"
  | "narrative"
  | "fragment"
  | "dialogue"
  | "title_audio"
  | "instruction"
  | "empty_translation";

export const sentences = sqliteTable(
  "sentences",
  {
    id: text("id").primaryKey().notNull(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    sourceSection: text("source_section"),
    suraytLat: text("surayt_lat").notNull(),
    suraytSerto: text("surayt_serto").notNull(),
    suraytSertoUnvocalized: text("surayt_serto_unvocalized").notNull(),
    translationNl: text("translation_nl").notNull(),
    translationEn: text("translation_en").notNull(),
    translationDe: text("translation_de").notNull(),
    category: text("category").notNull(),
    audioUrl: text("audio_url"),
    audioAltUrl: text("audio_alt_url"),
    audioVerified: integer("audio_verified").notNull().default(0),
    audioLocal: text("audio_local"),
    wordTokensJson: text("word_tokens_json").notNull(),
    sentenceKind: text("sentence_kind").$type<SentenceKind>().notNull().default("conversation"),
    audioBytes: integer("audio_bytes"),
    buildChunksJson: text("build_chunks_json"),
    sourceOrder: integer("source_order").notNull().default(0),
  },
  (table) => ({
    lessonKindIdx: index("idx_sentences_lesson_kind").on(table.lessonId, table.sentenceKind),
  })
);

export const sentenceWords = sqliteTable(
  "sentence_words",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sentenceId: text("sentence_id")
      .notNull()
      .references(() => sentences.id, { onDelete: "cascade" }),
    tokenNorm: text("token_norm").notNull(),
    wordId: text("word_id").references(() => words.id, { onDelete: "cascade" }),
    isCore: integer("is_core").notNull().default(1),
  },
  (table) => ({
    sentenceIdx: index("idx_sentence_words_sentence").on(table.sentenceId),
    wordIdx: index("idx_sentence_words_word").on(table.wordId),
  })
);
export type SentenceWordRow = typeof sentenceWords.$inferSelect;

export const alphabetLetters = sqliteTable("alphabet_letters", {
  id: text("id").primaryKey().notNull(),
  orderSyriac: integer("order_syriac").notNull(),
  orderLatin: integer("order_latin").notNull(),
  nameLat: text("name_lat").notNull(),
  latinChar: text("latin_char").notNull(),
  latinUpper: text("latin_upper").notNull(),
  phoneticValue: text("phonetic_value").notNull(),
  sertoIsolated: text("serto_isolated").notNull(),
  sertoInitial: text("serto_initial").notNull().default(""),
  sertoMedial: text("serto_medial").notNull().default(""),
  sertoFinal: text("serto_final").notNull().default(""),
  joiningType: text("joining_type").notNull().default("dual"),
  exampleInitialSerto: text("example_initial_serto").notNull().default(""),
  exampleMedialSerto: text("example_medial_serto").notNull().default(""),
  exampleFinalSerto: text("example_final_serto").notNull().default(""),
  isBegadkefat: integer("is_begadkefat").notNull().default(0),
  isVariant: integer("is_variant").notNull().default(0),
  begadkefatJson: text("begadkefat_json").notNull().default("[]"),
  pronunciationNoteNl: text("pronunciation_note_nl").notNull().default(""),
  examplesJson: text("examples_json").notNull().default("[]"),
  audioUrl: text("audio_url"),
  audioAltUrl: text("audio_alt_url"),
  audioVerified: integer("audio_verified").notNull().default(0),
  audioKind: text("audio_kind").notNull().default("letter_name"),
  audioExampleLabel: text("audio_example_label").notNull().default(""),
});

export const alphabetVowels = sqliteTable("alphabet_vowels", {
  id: text("id").primaryKey().notNull(),
  orderIndex: integer("order_index").notNull(),
  system: text("system").notNull(),
  nameLat: text("name_lat").notNull(),
  latinValue: text("latin_value").notNull(),
  symbolSerto: text("symbol_serto").notNull().default(""),
  position: text("position").notNull().default("above"),
  isShort: integer("is_short").notNull().default(0),
  explanationNl: text("explanation_nl").notNull().default(""),
  examplesJson: text("examples_json").notNull().default("[]"),
  audioUrl: text("audio_url"),
  audioAltUrl: text("audio_alt_url"),
  audioVerified: integer("audio_verified").notNull().default(0),
});

export const grammarSections = sqliteTable("grammar_sections", {
  id: text("id").primaryKey().notNull(),
  lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
  sourceSection: text("source_section").notNull(),
  orderIndex: integer("order_index").notNull(),
  titleNl: text("title_nl").notNull(),
  titleSuraytLat: text("title_surayt_lat").notNull().default(""),
  titleSuraytSerto: text("title_surayt_serto").notNull().default(""),
  summaryNl: text("summary_nl").notNull().default(""),
  blocksJson: text("blocks_json").notNull().default("{}"),
});

export const cultureNotes = sqliteTable("culture_notes", {
  id: text("id").primaryKey().notNull(),
  lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
  sourceSection: text("source_section").notNull(),
  category: text("category").notNull().default("culture"),
  titleNl: text("title_nl").notNull(),
  bodyNl: text("body_nl").notNull().default(""),
  tablesJson: text("tables_json").notNull().default("[]"),
  audioUrlsJson: text("audio_urls_json").notNull().default("[]"),
  imagesJson: text("images_json").notNull().default("[]"),
});

export const readingTexts = sqliteTable("reading_texts", {
  id: text("id").primaryKey().notNull(),
  orderIndex: integer("order_index").notNull(),
  sourceSection: text("source_section").notNull(),
  titleSuraytLat: text("title_surayt_lat").notNull(),
  titleSuraytSerto: text("title_surayt_serto").notNull().default(""),
  titleNl: text("title_nl").notNull(),
  authorLat: text("author_lat").notNull().default(""),
  authorSerto: text("author_serto").notNull().default(""),
  paragraphsJson: text("paragraphs_json").notNull().default("[]"),
  commentaryNl: text("commentary_nl").notNull().default(""),
  glossaryJson: text("glossary_json").notNull().default("[]"),
  exercisesJson: text("exercises_json").notNull().default("[]"),
});

export const lessonExercises = sqliteTable("lesson_exercises", {
  id: text("id").primaryKey().notNull(),
  lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
  sourceSection: text("source_section").notNull(),
  exerciseNumber: integer("exercise_number").notNull(),
  instructionNl: text("instruction_nl").notNull(),
  itemsJson: text("items_json").notNull().default("[]"),
});

export type SrsStatus = "new" | "learning" | "review";
/** Cards and backups from before FSRS-5 stored mastery, which is now derived on read. */
export type LegacySrsStatus = SrsStatus | "mastered";
export type SrsItemType = "word" | "sentence" | "conjugation" | "letter" | "vowel";
/** How an answer relates to the planned reviews; only `scheduled` answers drive planning. */
export type SrsAttemptType =
  "scheduled" | "extra_practice" | "retry" | "contextual_practice" | "skipped_check";
export type SkillPillar = "serto_reading" | "listening" | "vocabulary" | "grammar_roots";

export const srsCards = sqliteTable(
  "srs_cards",
  {
    itemId: text("item_id").primaryKey().notNull(),
    itemType: text("item_type").$type<SrsItemType>().notNull().default("word"),
    status: text("status").$type<SrsStatus>().notNull().default("new"),
    /** SM-2 leftover: unused, but NOT NULL in shipped databases and read by older app versions. */
    easinessFactor: real("easiness_factor").notNull().default(2.5),
    stability: real("stability").notNull().default(0.0),
    difficulty: real("difficulty").notNull().default(5.0),
    intervalDays: integer("interval_days").notNull().default(0),
    repetitions: integer("repetitions").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    correctStreak: integer("correct_streak").notNull().default(0),
    totalReviews: integer("total_reviews").notNull().default(0),
    totalCorrect: integer("total_correct").notNull().default(0),
    avgResponseMs: integer("avg_response_ms").notNull().default(0),
    lastReviewedAt: integer("last_reviewed_at"),
    nextReviewAt: integer("next_review_at").notNull(),
    meaningQualified: integer("meaning_qualified").notNull().default(0),
    /** Set while the item has no active content; the progress itself is kept. */
    archivedAt: integer("archived_at"),
  },
  (table) => ({
    nextReviewIdx: index("idx_srs_next_review").on(table.nextReviewAt),
    statusIdx: index("idx_srs_status").on(table.status),
  })
);

export const srsReviewLogs = sqliteTable(
  "srs_review_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: text("item_id").notNull(),
    skillPillar: text("skill_pillar").$type<SkillPillar>().notNull(),
    rating: integer("rating").notNull(), // 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
    isCorrect: integer("is_correct").notNull(), // 1 or 0
    responseTimeMs: integer("response_time_ms").notNull(),
    reviewedAt: integer("reviewed_at").notNull(), // Unix timestamp in ms
    attemptType: text("attempt_type").$type<SrsAttemptType>().notNull().default("scheduled"),
    itemType: text("item_type").$type<SrsItemType>(),
    elapsedDays: real("elapsed_days"),
    stabilityBefore: real("stability_before"),
    stabilityAfter: real("stability_after"),
    difficultyBefore: real("difficulty_before"),
    difficultyAfter: real("difficulty_after"),
    intervalDaysBefore: integer("interval_days_before"),
    intervalDaysAfter: integer("interval_days_after"),
  },
  (table) => ({
    reviewedAtIdx: index("idx_logs_reviewed_at").on(table.reviewedAt),
    itemIdIdx: index("idx_logs_item_id").on(table.itemId),
  })
);

/** Skill pillars passed since the last lapse of an item. */
export const srsItemPillars = sqliteTable(
  "srs_item_pillars",
  {
    itemId: text("item_id").notNull(),
    skillPillar: text("skill_pillar").$type<SkillPillar>().notNull(),
    passedAt: integer("passed_at").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.itemId, table.skillPillar] }),
  })
);

/** Dialogue sentences are practised in context and never planned as SRS cards. */
export const sentencePractice = sqliteTable("sentence_practice", {
  sentenceId: text("sentence_id").primaryKey().notNull(),
  correctStreak: integer("correct_streak").notNull().default(0),
  lapses: integer("lapses").notNull().default(0),
  lastPracticedAt: integer("last_practiced_at"),
});

/** Per-form review stats for paradigms; no FK cascade so content updates never wipe progress. */
export const paradigmFormProgress = sqliteTable(
  "paradigm_form_progress",
  {
    paradigmId: text("paradigm_id").notNull(),
    person: text("person").notNull(),
    attempts: integer("attempts").notNull().default(0),
    correctCount: integer("correct_count").notNull().default(0),
    lastIsCorrect: integer("last_is_correct"),
    lastPracticedAt: integer("last_practiced_at"),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.paradigmId, table.person] }),
  })
);

export const dailyActivity = sqliteTable("daily_activity", {
  dateIso: text("date_iso").primaryKey().notNull(), // YYYY-MM-DD
  studySeconds: integer("study_seconds").notNull().default(0),
  reviewsCompleted: integer("reviews_completed").notNull().default(0),
  lessonsCompleted: integer("lessons_completed").notNull().default(0),
  xpEarned: integer("xp_earned").notNull().default(0),
});

export type ExamType = "chapter" | "phase" | "script_phase";
export type ExamSessionStatus = "in_progress" | "abandoned" | "completed";

export const examResults = sqliteTable("exam_results", {
  examKey: text("exam_key").primaryKey().notNull(),
  examType: text("exam_type").$type<ExamType>().notNull(),
  passed: integer("passed").notNull().default(0),
  bestScore: integer("best_score").notNull().default(0),
  attempts: integer("attempts").notNull().default(0),
  needsRemediation: integer("needs_remediation").notNull().default(0),
  remediationWordIdsJson: text("remediation_word_ids_json").notNull().default("[]"),
  passedAt: integer("passed_at"),
  /** Strictest level passed; null when not passed, or passed at 80% before levels existed. */
  passedLevel: text("passed_level").$type<ExamLevel>(),
});

export const examSessions = sqliteTable("exam_sessions", {
  examKey: text("exam_key").primaryKey().notNull(),
  examType: text("exam_type").$type<ExamType>().notNull(),
  questionsJson: text("questions_json").notNull(),
  answersJson: text("answers_json").notNull().default("[]"),
  currentIndex: integer("current_index").notNull().default(0),
  leaveWarnings: integer("leave_warnings").notNull().default(0),
  startedAt: integer("started_at").notNull(),
  timeLimitSec: integer("time_limit_sec").notNull(),
  status: text("status").$type<ExamSessionStatus>().notNull().default("in_progress"),
  examLevel: text("exam_level").$type<ExamLevel>(),
});

export type StudyMilestoneStatus = "in_progress" | "completed";

export const studyMilestones = sqliteTable("study_milestones", {
  key: text("key").primaryKey().notNull(),
  status: text("status").$type<StudyMilestoneStatus>().notNull().default("completed"),
  bestScore: integer("best_score"),
  completedAt: integer("completed_at").notNull(),
});

export type SpeakingItemKind = "letter" | "vowel" | "word" | "sentence";
export type SpeakingStatus = "unspoken" | "needs_practice" | "confident";
export type SpeakingOutcome = "confident" | "needs_practice";
export type SpeakingMode = "silent" | "focus" | "all";

export const speakingProgress = sqliteTable(
  "speaking_progress",
  {
    itemId: text("item_id").primaryKey().notNull(),
    itemKind: text("item_kind").$type<SpeakingItemKind>().notNull(),
    status: text("status").$type<SpeakingStatus>().notNull().default("unspoken"),
    attempts: integer("attempts").notNull().default(0),
    confidentCount: integer("confident_count").notNull().default(0),
    pinned: integer("pinned").notNull().default(0),
    deferred: integer("deferred").notNull().default(0),
    lastPracticedAt: integer("last_practiced_at"),
  },
  (table) => ({
    kindIdx: index("idx_speaking_kind").on(table.itemKind),
    deferredIdx: index("idx_speaking_deferred").on(table.itemKind, table.deferred),
  })
);

export type FeedbackCategory = "bug" | "language" | "idea";
export type FeedbackOutboxStatus = "pending" | "sending" | "sent" | "failed";

export const feedbackOutbox = sqliteTable(
  "feedback_outbox",
  {
    id: text("id").primaryKey().notNull(),
    category: text("category").$type<FeedbackCategory>().notNull(),
    message: text("message").notNull(),
    route: text("route").notNull(),
    contextJson: text("context_json").notNull().default("{}"),
    breadcrumbsJson: text("breadcrumbs_json").notNull().default("[]"),
    screenshotUri: text("screenshot_uri"),
    includeScreenshot: integer("include_screenshot").notNull().default(1),
    status: text("status").$type<FeedbackOutboxStatus>().notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: integer("created_at").notNull(),
    sentAt: integer("sent_at"),
  },
  (table) => ({
    statusIdx: index("idx_feedback_status").on(table.status, table.createdAt),
  })
);

export type LessonRow = typeof lessons.$inferSelect;
export type WordRow = typeof words.$inferSelect;
export type LessonWordRow = typeof lessonWords.$inferSelect;
export type VerbConjugationRow = typeof verbConjugations.$inferSelect;
export type ParadigmRow = typeof paradigms.$inferSelect;
export type ParadigmFormRow = typeof paradigmForms.$inferSelect;
export type ParadigmFormProgressRow = typeof paradigmFormProgress.$inferSelect;
export type SentenceRow = typeof sentences.$inferSelect;
export type AlphabetLetterRow = typeof alphabetLetters.$inferSelect;
export type AlphabetVowelRow = typeof alphabetVowels.$inferSelect;
export type GrammarSectionRow = typeof grammarSections.$inferSelect;
export type CultureNoteRow = typeof cultureNotes.$inferSelect;
export type ReadingTextRow = typeof readingTexts.$inferSelect;
export type LessonExerciseRow = typeof lessonExercises.$inferSelect;
export type SrsCardRow = typeof srsCards.$inferSelect;
export type ExamResultDbRow = typeof examResults.$inferSelect;
export type ExamSessionDbRow = typeof examSessions.$inferSelect;
export type StudyMilestoneRow = typeof studyMilestones.$inferSelect;
export type SpeakingProgressRow = typeof speakingProgress.$inferSelect;
export type FeedbackOutboxRow = typeof feedbackOutbox.$inferSelect;
