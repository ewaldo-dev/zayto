import type {
  ExerciseQuestionStatus,
  ExerciseRowItem,
  LessonExerciseItem,
  ReadingScriptMode,
  ReadingTextItem,
} from "../../../core/db/repositories";
import { containsSyriacScript } from "../../../theme/typography";

export type ExerciseSectionTabKey = "A" | "B" | "C";
export type ExerciseFilterMode = "all" | "practice";

export interface TrackableExerciseItem {
  qKey: string;
  tabKey: ExerciseSectionTabKey;
  exercise: LessonExerciseItem;
  row: ExerciseRowItem;
  rowIndex: number;
  itemOrdinalInExercise: number;
  totalItemsInExercise: number;
}

export interface ExerciseTabSummary {
  key: ExerciseSectionTabKey;
  shortLabelNl: string;
  levelLabelNl: string;
  titleNl: string;
  exercises: LessonExerciseItem[];
  totalCount: number;
  understoodCount: number;
  practiceCount: number;
  estimatedMinutes: number;
}

export interface ExerciseProgressSummary {
  totalItems: number;
  understoodCount: number;
  practiceCount: number;
  progressPct: number;
}

export interface ExtractedScripts {
  latin: string;
  serto: string;
}

const TAB_META: Record<
  ExerciseSectionTabKey,
  { shortLabelNl: string; levelLabelNl: string; defaultTitleNl: string }
> = {
  A: {
    shortLabelNl: "Begrip",
    levelLabelNl: "Basis",
    defaultTitleNl: "Begripsvragen over het verhaal",
  },
  B: {
    shortLabelNl: "Grammatica",
    levelLabelNl: "Verdieping",
    defaultTitleNl: "Grammaticavragen",
  },
  C: {
    shortLabelNl: "Verdieping",
    levelLabelNl: "Algemeen",
    defaultTitleNl: "Algemene vragen",
  },
};

function normalizeTabKey(rawKey?: string): ExerciseSectionTabKey {
  if (rawKey === "B") return "B";
  if (rawKey === "C") return "C";
  return "A";
}

/**
 * Returns true if the row carries an answer. With a `scriptMode`, only content that is
 * visible in that mode counts, so reveal buttons never open an empty answer.
 */
export function hasExerciseAnswer(
  row: ExerciseRowItem,
  scriptMode?: ReadingScriptMode,
  showAllNl = true
): boolean {
  const fields = row.answerFields ?? [];
  if (!scriptMode) {
    return Boolean(row.answerNl || row.answerLat || row.answerSerto || fields.length > 0);
  }
  if (row.answerNl) return true;

  const showLatin = scriptMode === "both" || scriptMode === "latin";
  const showSerto = scriptMode === "both" || scriptMode === "serto";
  if (fields.length > 0) {
    return fields.some((field) =>
      Boolean(
        (showLatin && field.latin) || (showSerto && field.serto) || (showAllNl && field.noteNl)
      )
    );
  }
  return Boolean((showLatin && row.answerLat) || (showSerto && row.answerSerto));
}

/**
 * Returns true if an exercise row is a learner-trackable item (not a pure worked example
 * and not an empty row).
 */
export function isTrackableExerciseRow(row: ExerciseRowItem): boolean {
  if (row.isExample) return false;
  const hasPrompt = row.cells.some((c) => c.trim().length > 0);
  return hasPrompt || Boolean(row.questionNl) || hasExerciseAnswer(row);
}

/**
 * Splits a row's cells into distinct Latin and Western Syriac (Serto) strings.
 */
export function extractRowScripts(cells: string[]): ExtractedScripts {
  let latin = "";
  let serto = "";
  for (const raw of cells) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (containsSyriacScript(trimmed)) {
      serto = serto ? `${serto}\n${trimmed}` : trimmed;
    } else {
      latin = latin ? `${latin}\n${trimmed}` : trimmed;
    }
  }
  return { latin, serto };
}

/**
 * Flattens all trackable exercise items across all sections of a story in display order.
 */
export function flattenTrackableItems(story: ReadingTextItem): TrackableExerciseItem[] {
  const out: TrackableExerciseItem[] = [];
  for (const ex of story.exercises) {
    const tabKey = normalizeTabKey(ex.sectionKey);
    const trackableIndices: number[] = [];
    ex.items.forEach((row, rIdx) => {
      if (isTrackableExerciseRow(row)) {
        trackableIndices.push(rIdx);
      }
    });
    trackableIndices.forEach((rIdx, ordinalIdx) => {
      out.push({
        qKey: `${ex.id}_${rIdx}`,
        tabKey,
        exercise: ex,
        row: ex.items[rIdx],
        rowIndex: rIdx,
        itemOrdinalInExercise: ordinalIdx + 1,
        totalItemsInExercise: trackableIndices.length,
      });
    });
  }
  return out;
}

/**
 * Builds the 3 ordered section tabs (A: Begrip, B: Grammatica, C: Verdieping) with
 * honest item counts, progress counters, and rough micro-learning time estimates.
 */
export function buildExerciseTabs(
  story: ReadingTextItem,
  progressMap: Record<string, ExerciseQuestionStatus>
): ExerciseTabSummary[] {
  const grouped: Record<ExerciseSectionTabKey, LessonExerciseItem[]> = {
    A: [],
    B: [],
    C: [],
  };

  for (const ex of story.exercises) {
    grouped[normalizeTabKey(ex.sectionKey)].push(ex);
  }

  const order: ExerciseSectionTabKey[] = ["A", "B", "C"];
  const tabs: ExerciseTabSummary[] = [];

  for (const key of order) {
    const exercises = grouped[key];
    if (exercises.length === 0) continue;

    let totalCount = 0;
    let understoodCount = 0;
    let practiceCount = 0;

    for (const ex of exercises) {
      ex.items.forEach((row, rIdx) => {
        if (!isTrackableExerciseRow(row)) return;
        totalCount += 1;
        const st = progressMap[`${ex.id}_${rIdx}`];
        if (st === "understood") understoodCount += 1;
        else if (st === "practice") practiceCount += 1;
      });
    }

    const meta = TAB_META[key];
    const remaining = Math.max(0, totalCount - understoodCount);
    const secPerItem = key === "B" ? 35 : 40;
    const estimatedMinutes =
      remaining === 0 ? 0 : Math.max(1, Math.round((remaining * secPerItem) / 60));

    tabs.push({
      key,
      shortLabelNl: meta.shortLabelNl,
      levelLabelNl: meta.levelLabelNl,
      titleNl: exercises[0]?.sectionTitleNl || meta.defaultTitleNl,
      exercises,
      totalCount,
      understoodCount,
      practiceCount,
      estimatedMinutes,
    });
  }

  return tabs;
}

export function computeOverallProgress(tabs: ExerciseTabSummary[]): ExerciseProgressSummary {
  let totalItems = 0;
  let understoodCount = 0;
  let practiceCount = 0;

  for (const tab of tabs) {
    totalItems += tab.totalCount;
    understoodCount += tab.understoodCount;
    practiceCount += tab.practiceCount;
  }

  const progressPct = totalItems > 0 ? Math.round((understoodCount / totalItems) * 100) : 0;
  return { totalItems, understoodCount, practiceCount, progressPct };
}

/**
 * Finds the first item not yet marked "understood" (prioritizing items marked "practice"
 * or untouched items in tab order) for the one-tap "Ga verder" button.
 */
export function findResumeTarget(
  story: ReadingTextItem,
  progressMap: Record<string, ExerciseQuestionStatus>
): TrackableExerciseItem | null {
  const all = flattenTrackableItems(story);
  const firstPending = all.find((item) => progressMap[item.qKey] !== "understood");
  return firstPending ?? null;
}

/**
 * Returns whether an exercise still has at least one visible item under the active filter.
 */
export function hasVisibleRowsUnderFilter(
  exercise: LessonExerciseItem,
  progressMap: Record<string, ExerciseQuestionStatus>,
  filterMode: ExerciseFilterMode
): boolean {
  if (filterMode === "all") return exercise.items.some(isTrackableExerciseRow);
  return exercise.items.some(
    (row, rIdx) =>
      isTrackableExerciseRow(row) && progressMap[`${exercise.id}_${rIdx}`] === "practice"
  );
}

/**
 * Computes the next active index in Focus Mode after updating an item's status.
 * Under the "practice" filter, toggling or marking an item "understood" removes it
 * from the visible list, so the index stays in place (clamped) rather than skipping
 * the item that shifted down.
 */
export function computeNextFocusIndex(
  currentIndex: number,
  totalItems: number,
  filterMode: ExerciseFilterMode
): number {
  if (totalItems <= 1) return 0;
  if (filterMode === "practice") {
    return Math.min(currentIndex, totalItems - 2);
  }
  return Math.min(currentIndex + 1, totalItems - 1);
}
