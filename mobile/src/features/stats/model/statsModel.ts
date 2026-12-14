import {
  ExamResultRow,
  HeatmapDayCell,
  ScriptMasteryBreakdown,
  ScriptMasteryItem,
  VocabularyBreakdown,
} from "../../../core/db/repositories";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { LearningProgressSnapshot, PhaseProgressSummary } from "../../../engine/learningProgress";
import { LevelTier } from "../../../engine/levels";
import { ScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";

export type InkDotState = "new" | "learning" | "mastered";

export interface InkMosaicItem {
  id: string;
  kind: ScriptMasteryItem["kind"];
  serto: string;
  sound: string;
  nameLat: string;
  inkState: InkDotState;
  needsAttention: boolean;
  /** 0..1 visual mastery ratio for weak-tile progress indicator. */
  masteryRatio: number;
}

export interface InkMosaicGroup {
  key: "base_letter" | "variant" | "vowel";
  labelNl: string;
  learned: number;
  mastered: number;
  total: number;
  items: InkMosaicItem[];
}

export interface PhaseAwareLearnedKpi {
  valueLabel: string;
  captionNl: string;
  shortLabelNl: string;
}

export interface WeekActivitySummary {
  totalXp: number;
  totalReviews: number;
  totalStudySeconds: number;
  activeDays: number;
  defaultSelectedIndex: number;
}

export type PassportStageStatus = "completed" | "active" | "upcoming";

export interface PassportStageItem {
  key: string;
  kind: "script" | "cefr_phase";
  titleNl: string;
  cefrLabel: string;
  status: PassportStageStatus;
  defaultExpanded: boolean;
  stampScorePct: number | null;
  stampLabelNl: string | null;
  summaryMetaNl: string;
  scriptLessonsDone?: number;
  scriptLessonsTotal?: number;
  phaseSummary?: PhaseProgressSummary;
}

const SHORT_DAY_NL = ["Zo", "Ma", "Di", "Wo", "Do", "Vr", "Za"];
const FULL_DAY_NL = [
  "Zondag",
  "Maandag",
  "Dinsdag",
  "Woensdag",
  "Donderdag",
  "Vrijdag",
  "Zaterdag",
];

export function getShortDayLabelNl(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return "";
  return SHORT_DAY_NL[new Date(y, m - 1, d).getDay()] ?? "";
}

export function getFullDayLabelNl(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return "";
  return FULL_DAY_NL[new Date(y, m - 1, d).getDay()] ?? "";
}

export function formatRankTitle(tier: LevelTier): string {
  return `${tier.titleSuraytLat}: ${tier.titleNl}`;
}

export function formatWeakItemsButtonLabel(weakCount: number): string {
  if (weakCount <= 1) return "Oefen 1 teken";
  return `Oefen ${weakCount} tekens`;
}

export function formatStudyMinutes(seconds: number): string {
  if (seconds <= 0) return "0 min";
  if (seconds < 60) return "< 1 min";
  return `${Math.round(seconds / 60)} min`;
}

export function summarizeWeekActivity(cells: readonly HeatmapDayCell[]): WeekActivitySummary {
  let totalXp = 0;
  let totalReviews = 0;
  let totalStudySeconds = 0;
  let activeDays = 0;

  for (const c of cells) {
    totalXp += c.xpEarned;
    totalReviews += c.reviewsCompleted;
    totalStudySeconds += c.studySeconds;
    if (c.intensity > 0) activeDays += 1;
  }

  return {
    totalXp,
    totalReviews,
    totalStudySeconds,
    activeDays,
    defaultSelectedIndex: Math.max(0, cells.length - 1),
  };
}

export function resolvePhaseAwareLearnedKpi(
  progress: LearningProgressSnapshot,
  scriptMastery: ScriptMasteryBreakdown,
  breakdown: VocabularyBreakdown
): PhaseAwareLearnedKpi {
  if (progress.isScriptGateActive) {
    const valueLabel = `${scriptMastery.learnedTotal}/${scriptMastery.totalItems}`;
    return {
      valueLabel,
      captionNl: "Tekens geleerd",
      shortLabelNl: `${valueLabel} tekens`,
    };
  }
  const learnedWords = breakdown.learningCount + breakdown.reviewCount + breakdown.masteredCount;
  const wordNoun = learnedWords === 1 ? "woord" : "woorden";
  return {
    valueLabel: String(learnedWords),
    captionNl: learnedWords === 1 ? "Woord geleerd" : "Woorden geleerd",
    shortLabelNl: `${learnedWords} ${wordNoun}`,
  };
}

function resolveInkState(item: ScriptMasteryItem): InkDotState {
  if (item.status === "mastered") return "mastered";
  if (item.status !== "new" || item.totalReviews > 0) return "learning";
  return "new";
}

function resolveMasteryRatio(item: ScriptMasteryItem): number {
  if (item.status === "mastered") return 1;
  if (item.totalReviews <= 0) return 0.12;
  const accuracy = item.totalCorrect / item.totalReviews;
  return Math.max(0.15, Math.min(0.85, accuracy * 0.85));
}

export function buildInkMosaicGroups(scriptMastery: ScriptMasteryBreakdown): InkMosaicGroup[] {
  const weakIds = new Set(scriptMastery.weakItems.map((w) => w.id));
  const mapItem = (item: ScriptMasteryItem): InkMosaicItem => ({
    id: item.id,
    kind: item.kind,
    serto: item.serto,
    sound: item.sound,
    nameLat: item.nameLat,
    inkState: resolveInkState(item),
    needsAttention: weakIds.has(item.id),
    masteryRatio: resolveMasteryRatio(item),
  });

  const baseItems = scriptMastery.allItems.filter((i) => i.kind === "base_letter").map(mapItem);
  const variantItems = scriptMastery.allItems.filter((i) => i.kind === "variant").map(mapItem);
  const vowelItems = scriptMastery.allItems.filter((i) => i.kind === "vowel").map(mapItem);

  return [
    {
      key: "base_letter",
      labelNl: "Letters",
      learned: scriptMastery.baseLetters.learned,
      mastered: scriptMastery.baseLetters.mastered,
      total: scriptMastery.baseLetters.total,
      items: baseItems,
    },
    {
      key: "variant",
      labelNl: "Varianten",
      learned: scriptMastery.variants.learned,
      mastered: scriptMastery.variants.mastered,
      total: scriptMastery.variants.total,
      items: variantItems,
    },
    {
      key: "vowel",
      labelNl: "Klinkers",
      learned: scriptMastery.vowels.learned,
      mastered: scriptMastery.vowels.mastered,
      total: scriptMastery.vowels.total,
      items: vowelItems,
    },
  ];
}

export function buildPassportStages(
  progress: LearningProgressSnapshot,
  scriptPhase: ScriptPhaseSummary,
  scriptMastery: ScriptMasteryBreakdown,
  examResults: Readonly<Record<string, ExamResultRow>>
): PassportStageItem[] {
  const stages: PassportStageItem[] = [];

  const scriptStatus: PassportStageStatus = progress.isScriptGateActive ? "active" : "completed";
  const scriptExam = examResults[SCRIPT_PHASE_EXAM_KEY];
  const scriptStampScore =
    scriptStatus === "completed" && scriptExam?.passed ? scriptExam.bestScore : null;
  const scriptStampLabel =
    scriptStatus === "completed"
      ? scriptPhase.isSkipped
        ? "Vrijgesteld"
        : scriptStampScore !== null
          ? `${scriptStampScore}%`
          : "Behaald"
      : null;

  stages.push({
    key: "stage_script",
    kind: "script",
    titleNl: "Deel 1: Het Schrift",
    cefrLabel: "Pre-A1",
    status: scriptStatus,
    defaultExpanded: scriptStatus === "active",
    stampScorePct: scriptStampScore,
    stampLabelNl: scriptStampLabel,
    summaryMetaNl: `${scriptMastery.learnedTotal}/${scriptMastery.totalItems} tekens`,
    scriptLessonsDone: scriptPhase.completedCount,
    scriptLessonsTotal: scriptPhase.totalCount,
  });

  const activePhaseId = !progress.isScriptGateActive
    ? (progress.currentPhase?.phase.id ?? null)
    : null;

  for (const phaseSummary of progress.phases) {
    const displayNum = getDisplayPhaseNumber(phaseSummary.phase.id);
    const isCompleted = phaseSummary.phaseExamPassed;
    const isActive = !isCompleted && activePhaseId === phaseSummary.phase.id;
    const status: PassportStageStatus = isCompleted
      ? "completed"
      : isActive
        ? "active"
        : "upcoming";

    stages.push({
      key: `stage_phase_${phaseSummary.phase.id}`,
      kind: "cefr_phase",
      titleNl: `Fase ${displayNum}: ${phaseSummary.phase.title}`,
      cefrLabel: phaseSummary.phase.cefrLabel,
      status,
      defaultExpanded: status === "active",
      stampScorePct: isCompleted ? phaseSummary.phaseExamBestScore : null,
      stampLabelNl: isCompleted
        ? phaseSummary.phaseExamBestScore !== null
          ? `${phaseSummary.phaseExamBestScore}%`
          : "Behaald"
        : null,
      summaryMetaNl: `${phaseSummary.passedChapters}/${phaseSummary.totalChapters} hoofdstukken`,
      phaseSummary,
    });
  }

  return stages;
}
