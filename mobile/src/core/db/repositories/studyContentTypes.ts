import type { StudyMilestoneStatus } from "../../../db/schema";
import type { ScriptSpeakingMode } from "./ScriptSpeakingRepository";

export interface ScriptLessonProgressEntry {
  status: StudyMilestoneStatus;
  bestScore: number;
}

export type LearnerProfile = "beginner" | "heritage" | "reader";

export interface OnboardingPreferences {
  completed: boolean;
  learnerProfile: LearnerProfile;
  scriptAutoPlayAudio: boolean;
  scriptSpeakingEnabled: boolean;
  scriptSpeakingMode: ScriptSpeakingMode;
  legalAcceptedAt: string | null;
  legalVersion: string | null;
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
  { kind: "paragraph"; text: string } | { kind: "table"; rows: StudyTableCell[][] };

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
  "open_question" | "sentence_transform" | "grammar_rows" | "text_rewrite" | "fill_in_blank";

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
