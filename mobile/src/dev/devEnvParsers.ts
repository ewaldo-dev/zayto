import { getLearningPath, PARKED_LESSON_MIN_ORDER_INDEX } from "../engine/learningPathMeta";
import { SCRIPT_LESSONS, ScriptLessonId } from "../features/alphabet/engine/scriptCurriculum";
import {
  DevApplyMode,
  DevChapterTargetState,
  DevOnboardingMicMode,
  DevScriptExamState,
  DevScriptMasteryLevel,
  DevScriptPhaseConfig,
  ResolvedScriptPhase,
} from "./devProfileTypes";

export const VALID_CHAPTER_STATES = new Set<DevChapterTargetState>([
  "upcoming",
  "in_progress",
  "ready_for_exam",
  "needs_remediation",
  "passed",
  "mastered",
]);

export const VALID_SCRIPT_IDS = new Set<string>(SCRIPT_LESSONS.map((l) => l.id));
export const ALL_SCRIPT_IDS: ScriptLessonId[] = SCRIPT_LESSONS.map((l) => l.id);
export function getMaxLessonOrder(): number {
  return Math.max(...getLearningPath().phases.map((p) => p.maxOrder));
}
const MAX_SAFE_LEVEL = 100;
const MAX_SAFE_STREAK_DAYS = 3650;
const INTEGER_REGEX = /^-?\d+$/;

export function isAllowedChapterOrder(order: number): boolean {
  return (
    Number.isInteger(order) &&
    ((order >= 1 && order <= getMaxLessonOrder()) || order >= PARKED_LESSON_MIN_ORDER_INDEX)
  );
}

export function parseOptionalBool(raw: string | undefined): boolean | undefined {
  if (raw === undefined) return undefined;
  const norm = raw.trim().toLowerCase();
  if (norm === "true" || norm === "1" || norm === "yes") return true;
  if (norm === "false" || norm === "0" || norm === "no") return false;
  if (norm !== "") {
    console.warn(`[DevSeed] Ignoring invalid boolean env value "${raw}".`);
  }
  return undefined;
}

export function parseOptionalInt(
  raw: string | undefined,
  options: { min?: number; max?: number } = {}
): number | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  if (!INTEGER_REGEX.test(trimmed)) {
    console.warn(`[DevSeed] Ignoring invalid integer env value "${raw}".`);
    return undefined;
  }
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n)) {
    console.warn(`[DevSeed] Ignoring out-of-range integer env value "${raw}".`);
    return undefined;
  }
  const clampedMin = options.min !== undefined ? Math.max(options.min, n) : n;
  return options.max !== undefined ? Math.min(options.max, clampedMin) : clampedMin;
}

export function parseOptionalLevel(raw: string | undefined): number | undefined {
  return parseOptionalInt(raw, { min: 1, max: MAX_SAFE_LEVEL });
}

export function parseOptionalStreak(raw: string | undefined): number | undefined {
  return parseOptionalInt(raw, { min: 0, max: MAX_SAFE_STREAK_DAYS });
}

export function parseOptionalApplyMode(raw: string | undefined): DevApplyMode | undefined {
  if (!raw) return undefined;
  const norm = raw.trim().toLowerCase();
  if (norm === "always" || norm === "on_change") return norm;
  if (norm !== "") {
    console.warn(`[DevSeed] Ignoring invalid EXPO_PUBLIC_DEV_APPLY_MODE "${raw}".`);
  }
  return undefined;
}

export function parseOptionalMicMode(raw: string | undefined): DevOnboardingMicMode | undefined {
  if (!raw) return undefined;
  const norm = raw.trim().toLowerCase();
  if (norm === "system" || norm === "force_idle" || norm === "granted" || norm === "denied") {
    return norm;
  }
  if (norm !== "") {
    console.warn(`[DevSeed] Ignoring invalid onboardingMicMode "${raw}".`);
  }
  return undefined;
}

export function parseOptionalScriptExamState(
  raw: string | undefined
): DevScriptExamState | undefined {
  if (!raw) return undefined;
  const norm = raw.trim().toLowerCase();
  if (norm === "not_taken" || norm === "passed" || norm === "needs_remediation") {
    return norm;
  }
  if (norm !== "") {
    console.warn(`[DevSeed] Ignoring invalid EXPO_PUBLIC_DEV_SCRIPT_EXAM "${raw}".`);
  }
  return undefined;
}

export function defaultScriptMastery(
  completedCount: number,
  skipped: boolean,
  examState: DevScriptExamState
): DevScriptMasteryLevel {
  if (skipped || examState === "passed") return "review";
  if (completedCount > 0 || examState === "needs_remediation") return "learning";
  return "none";
}

export function normalizeScriptPhase(
  config: DevScriptPhaseConfig | undefined
): ResolvedScriptPhase {
  if (!config || config === "none") {
    return { completedIds: [], skipped: false, examState: "not_taken", mastery: "none" };
  }
  if (config === "skip") {
    return { completedIds: [], skipped: true, examState: "passed", mastery: "review" };
  }
  if (config === "ready_for_exam") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "not_taken",
      mastery: "learning",
    };
  }
  if (config === "needs_remediation") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "needs_remediation",
      mastery: "learning",
    };
  }
  if (config === "all") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "passed",
      mastery: "review",
    };
  }
  if (config === "mastered") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "passed",
      mastery: "mastered",
    };
  }

  const skipped = Boolean(config.skipped);
  let completedIds: ScriptLessonId[] = [];
  if (Array.isArray(config.completedIds)) {
    const valid = config.completedIds.filter((id) => VALID_SCRIPT_IDS.has(id));
    completedIds = ALL_SCRIPT_IDS.filter((id) => valid.includes(id));
  } else if (typeof config.completedCount === "number" && Number.isFinite(config.completedCount)) {
    const clamped = Math.max(0, Math.min(ALL_SCRIPT_IDS.length, Math.floor(config.completedCount)));
    completedIds = ALL_SCRIPT_IDS.slice(0, clamped);
  }

  const examState: DevScriptExamState = config.examState ?? (skipped ? "passed" : "not_taken");
  const mastery: DevScriptMasteryLevel =
    config.mastery ?? defaultScriptMastery(completedIds.length, skipped, examState);

  return { completedIds, skipped, examState, mastery };
}

export function parseEnvScriptLessons(raw: string | undefined): ResolvedScriptPhase | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "none" || trimmed === "0") {
    return { completedIds: [], skipped: false, examState: "not_taken", mastery: "none" };
  }
  if (trimmed === "skip" || trimmed === "skipped") {
    return { completedIds: [], skipped: true, examState: "passed", mastery: "review" };
  }
  if (trimmed === "ready_for_exam") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "not_taken",
      mastery: "learning",
    };
  }
  if (trimmed === "needs_remediation") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "needs_remediation",
      mastery: "learning",
    };
  }
  if (trimmed === "all" || trimmed === "passed") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "passed",
      mastery: "review",
    };
  }
  if (trimmed === "mastered") {
    return {
      completedIds: [...ALL_SCRIPT_IDS],
      skipped: false,
      examState: "passed",
      mastery: "mastered",
    };
  }

  // Single integer 1..N means first N script lessons completed
  if (/^\d+$/.test(trimmed)) {
    const count = Math.max(0, Math.min(ALL_SCRIPT_IDS.length, Number(trimmed)));
    return {
      completedIds: ALL_SCRIPT_IDS.slice(0, count),
      skipped: false,
      examState: "not_taken",
      mastery: count > 0 ? "learning" : "none",
    };
  }

  // Comma-separated list of orders ("1,2,4") or lesson IDs ("script_01_letters_a,...")
  const tokens = trimmed
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const picked = new Set<ScriptLessonId>();
  let invalidCount = 0;
  for (const token of tokens) {
    if (VALID_SCRIPT_IDS.has(token)) {
      picked.add(token as ScriptLessonId);
      continue;
    }
    if (/^\d+$/.test(token)) {
      const orderNum = Number(token);
      const match = SCRIPT_LESSONS.find((l) => l.order === orderNum);
      if (match) {
        picked.add(match.id);
        continue;
      }
    }
    invalidCount += 1;
  }

  if (picked.size === 0) {
    console.warn(`[DevSeed] Ignoring unrecognized EXPO_PUBLIC_DEV_SCRIPT_LESSONS "${raw}".`);
    return undefined;
  }
  if (invalidCount > 0) {
    console.warn(
      `[DevSeed] Ignored ${invalidCount} invalid token(s) in EXPO_PUBLIC_DEV_SCRIPT_LESSONS "${raw}".`
    );
  }
  const completedIds = ALL_SCRIPT_IDS.filter((id) => picked.has(id));
  return {
    completedIds,
    skipped: false,
    examState: "not_taken",
    mastery: "learning",
  };
}

export function parseEnvChapterStates(
  raw: string | undefined
): Record<number, DevChapterTargetState> {
  const result: Record<number, DevChapterTargetState> = {};
  if (!raw || !raw.trim()) return result;
  for (const part of raw.split(",")) {
    const [orderStr, stateStr] = part.split(":").map((s) => s.trim());
    if (!orderStr || !INTEGER_REGEX.test(orderStr) || !stateStr) {
      if (part.trim()) {
        console.warn(`[DevSeed] Ignoring invalid chapter state entry "${part.trim()}".`);
      }
      continue;
    }
    const order = Number(orderStr);
    const state = stateStr.toLowerCase() as DevChapterTargetState;
    if (isAllowedChapterOrder(order) && VALID_CHAPTER_STATES.has(state)) {
      result[order] = state;
    } else {
      console.warn(`[DevSeed] Ignoring invalid chapter state entry "${part.trim()}".`);
    }
  }
  return result;
}

export function parseEnvPhaseList(raw: string | undefined): number[] | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  if (trimmed.toLowerCase() === "none") return [];
  const validIds = new Set(getLearningPath().phases.map((p) => p.id));
  const ids = new Set<number>();
  for (const token of trimmed.split(",")) {
    const t = token.trim();
    if (!t || !INTEGER_REGEX.test(t)) continue;
    const n = Number(t);
    if (validIds.has(n)) {
      ids.add(n);
    }
  }
  if (ids.size === 0) {
    console.warn(`[DevSeed] Ignoring unrecognized EXPO_PUBLIC_DEV_PASSED_PHASES "${raw}".`);
    return undefined;
  }
  return Array.from(ids).sort((a, b) => a - b);
}
