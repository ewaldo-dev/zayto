import { formatShortDateNl } from "../../../core/utils/shortDateNl";
import {
  ExamResultRow,
  HeatmapDayCell,
  ScriptMasteryBreakdown,
  ScriptMasteryItem,
  VocabularyBreakdown,
} from "../../../core/db/repositories";
import { BEFORE_START_LABEL_NL, formatChapterCountsNl } from "../../../engine/chapterCountsFormatter";
import { getDisplayPhaseNumber, getLearningPath } from "../../../engine/learningPathMeta";
import { LearningProgressSnapshot, PhaseProgressSummary } from "../../../engine/learningProgress";
import { LevelTier } from "../../../engine/levels";
import { ScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../alphabet/engine/scriptExamEngine";
import { countLearnedWords } from "../../../engine/srsMastery";
import { getScriptWording } from "../../../engine/scriptWording";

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
  shortLabelNl: string;
  valueLabel: string;
  captionNl: string;
}

export interface WeekActivitySummary {
  totalXp: number;
  totalStudySeconds: number;
  activeDays: number;
  defaultSelectedIndex: number;
}

export type PassportStageStatus = "completed" | "active" | "before_start" | "upcoming";

export interface PassportStageItem {
  key: string;
  kind: "script" | "phase";
  titleNl: string;
  status: PassportStageStatus;
  defaultExpanded: boolean;
  showVocabOverview: boolean;
  stampLabelNl: string | null;
  summaryMetaNl: string;
  /** Normalized completion ratio (0..1) used by the active stage progress arc. */
  progressRatio: number;
  scriptLessonsDone?: number;
  scriptLessonsTotal?: number;
  /** Set when Part 2 opened without every script lesson; says how. */
  scriptShortcutIntroNl?: string;
  /** Chapter the learner is in, only set on the active phase. */
  activeLessonId?: string | null;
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
  let totalStudySeconds = 0;
  let activeDays = 0;

  for (const c of cells) {
    totalXp += c.xpEarned;
    totalStudySeconds += c.studySeconds;
    if (c.intensity > 0) activeDays += 1;
  }

  return {
    totalXp,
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
      shortLabelNl: `${valueLabel} tekens geleerd`,
      valueLabel,
      captionNl: "Tekens geleerd",
    };
  }
  const learnedWords = countLearnedWords(breakdown);
  const wordNoun = learnedWords === 1 ? "woord" : "woorden";
  return {
    shortLabelNl: `${learnedWords} ${wordNoun} geleerd`,
    valueLabel: learnedWords.toLocaleString("nl-NL"),
    captionNl: learnedWords === 1 ? "Woord geleerd" : "Woorden geleerd",
  };
}

function resolveInkState(item: ScriptMasteryItem): InkDotState {
  if (item.status === "mastered") return "mastered";
  if (item.isLearned) return "learning";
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

/** A completed stage shows its first pass date; without a known date the old line stays. */
function formatCompletionMetaNl(
  verbNl: "Behaald" | "Aangetoond",
  exam: ExamResultRow | undefined,
  fallbackNl: string
): string {
  if (!exam?.passed || !exam.passedAt) return fallbackNl;
  return `${verbNl} op ${formatShortDateNl(new Date(exam.passedAt))}`;
}

export function buildPassportStages(
  progress: LearningProgressSnapshot,
  scriptPhase: ScriptPhaseSummary,
  scriptMastery: ScriptMasteryBreakdown,
  examResults: Readonly<Record<string, ExamResultRow>>
): PassportStageItem[] {
  const stages: PassportStageItem[] = [];

  const isScriptOpen =
    getLearningPath().scriptTrack === "beside"
      ? !scriptPhase.isPhaseFullyPassed
      : progress.isScriptGateActive;
  const scriptStatus: PassportStageStatus = isScriptOpen ? "active" : "completed";
  const scriptExam = examResults[SCRIPT_PHASE_EXAM_KEY];
  const scriptStampScore =
    scriptStatus === "completed" && scriptExam?.passed ? scriptExam.bestScore : null;
  const scriptShortcut = scriptStatus === "completed" && scriptPhase.isSkipped;
  const scriptStampLabel =
    scriptStatus === "completed"
      ? scriptPhase.isSkipped
        ? scriptStampScore !== null
          ? `${scriptStampScore}%`
          : "Overgeslagen"
        : scriptStampScore !== null
          ? `${scriptStampScore}%`
          : "Behaald"
      : null;

  const scriptProgressRatio =
    scriptMastery.totalItems > 0
      ? Math.max(0, Math.min(1, scriptMastery.learnedTotal / scriptMastery.totalItems))
      : 0;

  const scriptCountMeta = `${scriptMastery.learnedTotal}/${scriptMastery.totalItems} tekens geleerd`;

  stages.push({
    key: "stage_script",
    kind: "script",
    titleNl: getScriptWording().partTitleNl,
    status: scriptStatus,
    defaultExpanded: scriptStatus === "active",
    showVocabOverview: false,
    stampLabelNl: scriptStampLabel,
    summaryMetaNl:
      scriptStatus !== "completed"
        ? scriptCountMeta
        : scriptShortcut && !scriptPhase.phaseExamPassed
          ? "Schrift overgeslagen"
          : formatCompletionMetaNl(
              scriptShortcut ? "Aangetoond" : "Behaald",
              scriptExam,
              scriptShortcut ? "Schrift aangetoond" : scriptCountMeta
            ),
    progressRatio: scriptStatus === "completed" ? 1 : scriptProgressRatio,
    scriptLessonsDone: scriptPhase.completedCount,
    scriptLessonsTotal: scriptPhase.totalCount,
    scriptShortcutIntroNl: !scriptShortcut
      ? undefined
      : scriptPhase.phaseExamPassed
        ? `Je hebt ${getScriptWording().examInSentenceNl} gehaald zonder alle schriftlessen te doen.`
        : "Je hebt het schrift overgeslagen.",
  });

  const activePhaseId = !progress.isScriptGateActive
    ? (progress.currentPhase?.phase.id ?? null)
    : null;
  const allPhasesCompleted =
    !progress.isScriptGateActive &&
    progress.phases.length > 0 &&
    progress.phases.every((p) => p.phaseExamPassed || p.isBeforeStart);

  progress.phases.forEach((phaseSummary, idx) => {
    const displayNum = getDisplayPhaseNumber(phaseSummary.phase.id);
    const isCompleted = phaseSummary.phaseExamPassed;
    const isActive = !isCompleted && activePhaseId === phaseSummary.phase.id;
    const status: PassportStageStatus = isCompleted
      ? "completed"
      : isActive
        ? "active"
        : phaseSummary.isBeforeStart
          ? "before_start"
          : "upcoming";
    const isLastCompletedFallback = allPhasesCompleted && idx === progress.phases.length - 1;
    const showVocabOverview = isActive || isLastCompletedFallback;

    const phaseRatio =
      phaseSummary.totalChapters > 0
        ? Math.max(0, Math.min(1, phaseSummary.passedChapters / phaseSummary.totalChapters))
        : 0;

    const chapterCountsNl = formatChapterCountsNl(phaseSummary);
    const phaseCountMeta = `${phaseSummary.passedChapters}/${phaseSummary.totalChapters} hoofdstukken`;

    stages.push({
      key: `stage_phase_${phaseSummary.phase.id}`,
      kind: "phase",
      titleNl: `Fase ${displayNum}: ${phaseSummary.phase.title}`,
      status,
      defaultExpanded: showVocabOverview,
      showVocabOverview,
      stampLabelNl: isCompleted
        ? phaseSummary.phaseExamBestScore !== null
          ? `${phaseSummary.phaseExamBestScore}%`
          : "Behaald"
        : null,
      summaryMetaNl:
        (status === "before_start" ? BEFORE_START_LABEL_NL : chapterCountsNl) ??
        (isCompleted
          ? formatCompletionMetaNl(
              "Behaald",
              examResults[phaseSummary.phaseExamKey],
              phaseCountMeta
            )
          : phaseCountMeta),
      activeLessonId: isActive ? progress.activeLessonId : null,
      progressRatio: isCompleted ? 1 : phaseRatio,
      phaseSummary,
    });
  });

  return stages;
}
