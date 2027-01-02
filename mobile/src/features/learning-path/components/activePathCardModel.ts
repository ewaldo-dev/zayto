import { getPhaseExamSize } from "../../../engine/examSize";
import { LessonRoundMeta } from "../../../engine/learningPathMeta";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { getScriptWording } from "../../../engine/scriptWording";

export type ActivePathCardTone = "primary" | "terracotta" | "saffron";

export interface ActivePathCardModel {
  tone: ActivePathCardTone;
  kickerNl?: string;
  titleNl: string;
  subtitleNl?: string;
  sertoText?: string;
  latinSubtitleNl?: string;
  metaNl?: string;
  progressPercent?: number;
  accessibilityActionNl: string;
}

export interface ChapterActiveCardInput {
  orderIndex: number;
  shortTitle: string;
  titleSuraytSerto: string;
  titleSuraytLat: string;
  learnedWords: number;
  totalWords: number;
  progressPercent: number;
  roundMeta: LessonRoundMeta;
  /** Set only while the lesson is unopened but shares words with earlier lessons. */
  headStartNl?: string;
  isReadyForExam: boolean;
  isNeedsRemediation: boolean;
}

export interface PhaseExamActiveCardInput {
  displayPhaseNum: number;
  phaseTitle: string;
  needsRemediation: boolean;
  isScriptPhase?: boolean;
}

export interface ScriptLessonActiveCardInput {
  order: number;
  dashboardTitleNl: string;
  roundMetaNl: string;
  sertoPreview: string;
}

/**
 * Builds the view model for an active chapter card (lesson, ready for exam, or remediation).
 * Regular lessons omit the chapter-number kicker because the rail node already displays the number.
 * Exam and remediation states use a short kicker so the chapter title never gets a prefix or truncates.
 */
export function buildChapterActiveCardModel(input: ChapterActiveCardInput): ActivePathCardModel {
  const {
    orderIndex,
    shortTitle,
    titleSuraytSerto,
    titleSuraytLat,
    learnedWords,
    totalWords,
    progressPercent,
    roundMeta,
    headStartNl,
    isReadyForExam,
    isNeedsRemediation,
  } = input;

  if (isNeedsRemediation) {
    return {
      tone: "terracotta",
      kickerNl: `HOOFDSTUK ${orderIndex}: FOUTEN OEFENEN`,
      titleNl: shortTitle,
      subtitleNl: "5 fouten oefenen voor herkansing",
      accessibilityActionNl: "Oefen fouten",
    };
  }

  if (isReadyForExam) {
    return {
      tone: "primary",
      kickerNl: `HOOFDSTUK ${orderIndex}: TOETS`,
      titleNl: shortTitle,
      subtitleNl: "12 vragen, bewijs je beheersing",
      accessibilityActionNl: "Start toets",
    };
  }

  const hasProgress = learnedWords > 0;
  const cleanedSerto = cleanSertoDisplay(titleSuraytSerto);
  const isFinalRound =
    roundMeta.totalRounds === 1 || roundMeta.currentRound >= roundMeta.totalRounds;
  const roundLabelNl = isFinalRound
    ? "Laatste ronde"
    : `Ronde ${roundMeta.currentRound}/${roundMeta.totalRounds}`;
  const roundMetaNl = hasProgress ? `${roundLabelNl} (${learnedWords}/${totalWords})` : undefined;

  return {
    tone: "primary",
    titleNl: shortTitle,
    sertoText: cleanedSerto || undefined,
    latinSubtitleNl: titleSuraytLat ? `(${titleSuraytLat})` : undefined,
    metaNl: headStartNl ?? roundMetaNl,
    progressPercent: hasProgress ? progressPercent : undefined,
    accessibilityActionNl: hasProgress && !headStartNl ? "Ga verder met les" : "Start les",
  };
}

/**
 * Builds the view model for an active phase exam card (including Phase 1: Het Schrift).
 */
export function buildPhaseExamActiveCardModel(
  input: PhaseExamActiveCardInput
): ActivePathCardModel {
  const { displayPhaseNum, phaseTitle, needsRemediation, isScriptPhase = false } = input;

  const wording = getScriptWording();
  const examLabelNl = isScriptPhase ? wording.examShortNl : `Fasetoets ${displayPhaseNum}`;

  if (needsRemediation) {
    return {
      tone: "terracotta",
      kickerNl: `${examLabelNl.toUpperCase()}: FOUTEN OEFENEN`,
      titleNl: phaseTitle,
      subtitleNl: "5 fouten oefenen voor herkansing",
      accessibilityActionNl: "Oefen fouten",
    };
  }

  return {
    tone: "saffron",
    kickerNl: examLabelNl.toUpperCase(),
    titleNl: phaseTitle,
    subtitleNl: isScriptPhase
      ? wording.examCardSubtitleNl
      : `${getPhaseExamSize().questionCount} vragen → Rond deze fase af`,
    accessibilityActionNl: isScriptPhase ? wording.examStartCtaNl : "Start fasetoets",
  };
}

/**
 * Builds the view model for an active Part 1 script lesson card (S1..S5).
 * Omits a duplicate S-number kicker because the rail node already displays S1..S5.
 */
export function buildScriptLessonActiveCardModel(
  input: ScriptLessonActiveCardInput
): ActivePathCardModel {
  return {
    tone: "primary",
    titleNl: input.dashboardTitleNl,
    subtitleNl: input.roundMetaNl,
    sertoText: input.sertoPreview || undefined,
    accessibilityActionNl: `Start schriftles S${input.order}`,
  };
}
