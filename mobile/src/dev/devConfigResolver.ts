import { getLearningPath } from "../engine/learningPathMeta";
import { totalXpForLevel } from "../engine/levels";
import {
  ALL_SCRIPT_IDS,
  defaultScriptMastery,
  isAllowedChapterOrder,
  getMaxLessonOrder,
  normalizeScriptPhase,
  parseEnvChapterStates,
  parseEnvPhaseList,
  parseEnvScriptLessons,
  parseOptionalApplyMode,
  parseOptionalBool,
  parseOptionalInt,
  parseOptionalLevel,
  parseOptionalMicMode,
  parseOptionalScriptExamState,
  parseOptionalStreak,
  VALID_CHAPTER_STATES,
} from "./devEnvParsers";
import { DevPresetName, getDevPreset, isDevPresetName } from "./devPresets";
import {
  DevApplyMode,
  DevChapterTargetState,
  DevExperienceConfig,
  DevOnboardingMicMode,
  DevPresetConfig,
  DevReviewDueConfig,
  ResolvedDevExperienceProfile,
  ResolvedReviewDueConfig,
  ResolvedScriptPhase,
} from "./devProfileTypes";

export type DevEnvRecord = Record<string, string | undefined>;

function buildChapterRange(completedThrough: number): Record<number, DevChapterTargetState> {
  if (!Number.isFinite(completedThrough)) return {};
  const clamped = Math.max(0, Math.min(getMaxLessonOrder(), Math.floor(completedThrough)));
  const map: Record<number, DevChapterTargetState> = {};
  for (let order = 1; order <= clamped; order++) {
    map[order] = "passed";
  }
  return map;
}

function derivePassedPhasesFromChapters(chapters: Record<number, DevChapterTargetState>): number[] {
  const passed: number[] = [];
  for (const phase of getLearningPath().phases) {
    let allPassed = true;
    for (let order = phase.minOrder; order <= phase.maxOrder; order++) {
      const state = chapters[order];
      if (state !== "passed" && state !== "mastered") {
        allPassed = false;
        break;
      }
    }
    if (allPassed) {
      passed.push(phase.id);
    }
  }
  return passed;
}

function cleanChaptersMap(
  chapters: Record<number, DevChapterTargetState>
): Record<number, DevChapterTargetState> {
  const cleaned: Record<number, DevChapterTargetState> = {};
  const keys = Object.keys(chapters)
    .map(Number)
    .filter(isAllowedChapterOrder)
    .sort((a, b) => a - b);
  for (const order of keys) {
    const state = chapters[order];
    if (state && state !== "upcoming" && VALID_CHAPTER_STATES.has(state)) {
      cleaned[order] = state;
    }
  }
  return cleaned;
}

function toSafeCount(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function normalizeReviewDue(config: DevReviewDueConfig | undefined): ResolvedReviewDueConfig {
  if (!config) {
    return { dueWordCount: 0, struggleWordCount: 0, missedTodayCount: 0, listeningPassed: false };
  }
  const dueWordCount = toSafeCount(config.dueWordCount);
  return {
    dueWordCount,
    struggleWordCount: Math.min(dueWordCount, toSafeCount(config.struggleWordCount)),
    missedTodayCount: toSafeCount(config.missedTodayCount),
    listeningPassed: Boolean(config.listeningPassed),
  };
}

function buildDisabledProfile(
  applyMode: DevApplyMode
): ResolvedDevExperienceProfile<DevPresetName> {
  return {
    enabled: false,
    applyMode,
    preset: null,
    totalXp: 0,
    todayXp: 0,
    streakDays: 0,
    streakEndedDaysAgo: 1,
    scriptPhase: { completedIds: [], skipped: false, examState: "not_taken", mastery: "none" },
    chapters: {},
    passedPhaseExams: [],
    onboardingMicMode: "system",
    onboardingCompleted: false,
    welcomeBackPending: false,
    reviewDue: {
      dueWordCount: 0,
      struggleWordCount: 0,
      missedTodayCount: 0,
      listeningPassed: false,
    },
    srsWordGroups: [],
    skippedCheck: null,
    unfinishedExam: null,
    reminder: null,
    offersClosed: false,
  };
}

/**
 * Merges preset defaults, `devStartupConfig.ts`, and `EXPO_PUBLIC_DEV_*` environment variables
 * into a fully normalized profile. Precedence: env > fileConfig > preset > safe defaults.
 * An unrecognized non-empty `EXPO_PUBLIC_DEV_PRESET` aborts seeding completely (no-op + warning)
 * so typos never silently wipe local developer progress.
 */
export function resolveDevExperienceConfig(
  fileConfig: DevExperienceConfig<DevPresetName>,
  env: DevEnvRecord = process.env
): ResolvedDevExperienceProfile<DevPresetName> {
  const envEnabled = parseOptionalBool(env.EXPO_PUBLIC_DEV_SEED_ENABLED);
  const enabled = envEnabled ?? Boolean(fileConfig.enabled);

  const envApplyMode = parseOptionalApplyMode(env.EXPO_PUBLIC_DEV_APPLY_MODE);
  const applyMode: DevApplyMode = envApplyMode ?? fileConfig.applyMode ?? "on_change";

  const envPresetRaw = env.EXPO_PUBLIC_DEV_PRESET?.trim().toLowerCase();
  if (envPresetRaw && !isDevPresetName(envPresetRaw)) {
    console.warn(
      `[DevSeed] Unknown EXPO_PUBLIC_DEV_PRESET "${env.EXPO_PUBLIC_DEV_PRESET}". Aborting dev seed to protect local data.`
    );
    return buildDisabledProfile(applyMode);
  }

  const presetName: DevPresetName | null = envPresetRaw
    ? (envPresetRaw as DevPresetName)
    : fileConfig.preset && isDevPresetName(fileConfig.preset)
      ? fileConfig.preset
      : null;

  const presetBase: DevPresetConfig | null = presetName ? getDevPreset(presetName) : null;

  const envTotalXp = parseOptionalInt(env.EXPO_PUBLIC_DEV_TOTAL_XP, { min: 0 });
  const envLevel = parseOptionalLevel(env.EXPO_PUBLIC_DEV_LEVEL);

  let totalXp = 0;
  if (envTotalXp !== undefined) {
    totalXp = envTotalXp;
  } else if (envLevel !== undefined) {
    totalXp = totalXpForLevel(envLevel);
  } else if (typeof fileConfig.totalXp === "number" && Number.isFinite(fileConfig.totalXp)) {
    totalXp = Math.max(0, Math.floor(fileConfig.totalXp));
  } else if (typeof fileConfig.level === "number" && Number.isFinite(fileConfig.level)) {
    totalXp = totalXpForLevel(fileConfig.level);
  } else if (typeof presetBase?.totalXp === "number" && Number.isFinite(presetBase.totalXp)) {
    totalXp = Math.max(0, Math.floor(presetBase.totalXp));
  } else if (typeof presetBase?.level === "number" && Number.isFinite(presetBase.level)) {
    totalXp = totalXpForLevel(presetBase.level);
  }

  const envStreak = parseOptionalStreak(env.EXPO_PUBLIC_DEV_STREAK_DAYS);
  const rawStreak = envStreak ?? fileConfig.streakDays ?? presetBase?.streakDays ?? 0;
  const streakDays = Number.isFinite(rawStreak) ? Math.max(0, Math.floor(rawStreak)) : 0;

  const envTodayXp = parseOptionalInt(env.EXPO_PUBLIC_DEV_TODAY_XP, { min: 0 });
  const rawTodayXp =
    envTodayXp ??
    fileConfig.todayXp ??
    presetBase?.todayXp ??
    (streakDays > 0 ? Math.min(60, totalXp) : 0);
  const clampedTodayXp = Number.isFinite(rawTodayXp)
    ? Math.max(0, Math.min(totalXp, Math.floor(rawTodayXp)))
    : 0;
  // Keep streakDays and todayXp mutually consistent: if caller explicitly set todayXp > 0
  // without specifying streakDays === 0, bump streakDays to 1; otherwise zero todayXp when streakDays === 0.
  const explicitZeroStreak =
    envStreak === 0 ||
    (envStreak === undefined && (fileConfig.streakDays === 0 || presetBase?.streakDays === 0));
  const todayXp = explicitZeroStreak ? 0 : clampedTodayXp;
  const effectiveStreakDays = streakDays === 0 && todayXp > 0 ? 1 : streakDays;

  // Script phase
  const envScript = parseEnvScriptLessons(env.EXPO_PUBLIC_DEV_SCRIPT_LESSONS);
  const envScriptExam = parseOptionalScriptExamState(env.EXPO_PUBLIC_DEV_SCRIPT_EXAM);
  const baseScriptPhase =
    envScript ?? normalizeScriptPhase(fileConfig.scriptPhase ?? presetBase?.scriptPhase);
  let scriptPhase: ResolvedScriptPhase = baseScriptPhase;
  if (envScriptExam) {
    const needsFullTargets =
      envScriptExam === "needs_remediation" &&
      !baseScriptPhase.skipped &&
      baseScriptPhase.completedIds.length === 0;
    const completedIds = needsFullTargets ? [...ALL_SCRIPT_IDS] : baseScriptPhase.completedIds;
    scriptPhase = {
      ...baseScriptPhase,
      completedIds,
      examState: envScriptExam,
      mastery:
        baseScriptPhase.mastery === "none"
          ? defaultScriptMastery(completedIds.length, baseScriptPhase.skipped, envScriptExam)
          : baseScriptPhase.mastery,
    };
  }

  // Chapters
  let chapters: Record<number, DevChapterTargetState> = {};
  if (typeof presetBase?.completedThroughChapter === "number") {
    chapters = { ...chapters, ...buildChapterRange(presetBase.completedThroughChapter) };
  }
  if (presetBase?.chapters) {
    chapters = { ...chapters, ...presetBase.chapters };
  }
  if (
    typeof fileConfig.completedThroughChapter === "number" &&
    Number.isFinite(fileConfig.completedThroughChapter)
  ) {
    chapters = buildChapterRange(fileConfig.completedThroughChapter);
  }
  if (fileConfig.chapters) {
    chapters = { ...chapters, ...fileConfig.chapters };
  }
  const envCompletedThrough = parseOptionalInt(env.EXPO_PUBLIC_DEV_COMPLETED_THROUGH_CHAPTER, {
    min: 0,
  });
  if (envCompletedThrough !== undefined) {
    chapters = buildChapterRange(envCompletedThrough);
  }
  const envChapterOverrides = parseEnvChapterStates(env.EXPO_PUBLIC_DEV_CHAPTER_STATES);
  chapters = cleanChaptersMap({ ...chapters, ...envChapterOverrides });

  // Phase exams
  const envPassedPhases = parseEnvPhaseList(env.EXPO_PUBLIC_DEV_PASSED_PHASES);
  const { phases, previousPath } = getLearningPath();
  const validPhaseIds = new Set([...phases, ...(previousPath?.phases ?? [])].map((p) => p.id));
  const hasChapterOverride =
    envCompletedThrough !== undefined ||
    Object.keys(envChapterOverrides).length > 0 ||
    fileConfig.completedThroughChapter !== undefined ||
    fileConfig.chapters !== undefined;
  let passedPhaseExams: number[];
  if (envPassedPhases !== undefined) {
    passedPhaseExams = envPassedPhases;
  } else if (Array.isArray(fileConfig.passedPhaseExams)) {
    passedPhaseExams = Array.from(
      new Set(fileConfig.passedPhaseExams.filter((id) => validPhaseIds.has(id)))
    ).sort((a, b) => a - b);
  } else if (!hasChapterOverride && Array.isArray(presetBase?.passedPhaseExams)) {
    passedPhaseExams = Array.from(
      new Set(presetBase.passedPhaseExams.filter((id) => validPhaseIds.has(id)))
    ).sort((a, b) => a - b);
  } else {
    passedPhaseExams = derivePassedPhasesFromChapters(chapters);
  }

  const envMicMode = parseOptionalMicMode(env.EXPO_PUBLIC_DEV_MIC_MODE);
  const onboardingMicMode: DevOnboardingMicMode =
    envMicMode ??
    parseOptionalMicMode(fileConfig.onboardingMicMode) ??
    parseOptionalMicMode(presetBase?.onboardingMicMode) ??
    "system";

  const onboardingCompleted = Boolean(
    fileConfig.onboardingCompleted ?? presetBase?.onboardingCompleted ?? false
  );
  const welcomeBackPending = Boolean(
    fileConfig.welcomeBackPending ?? presetBase?.welcomeBackPending ?? false
  );
  const reviewDue = normalizeReviewDue(fileConfig.reviewDue ?? presetBase?.reviewDue);

  return {
    enabled,
    applyMode,
    preset: presetName,
    totalXp,
    todayXp,
    streakDays: effectiveStreakDays,
    streakEndedDaysAgo: Math.max(
      1,
      Math.floor(fileConfig.streakEndedDaysAgo ?? presetBase?.streakEndedDaysAgo ?? 1)
    ),
    scriptPhase,
    chapters,
    passedPhaseExams,
    onboardingMicMode,
    onboardingCompleted,
    welcomeBackPending,
    reviewDue,
    srsWordGroups: fileConfig.srsWordGroups ?? presetBase?.srsWordGroups ?? [],
    skippedCheck: fileConfig.skippedCheck ?? presetBase?.skippedCheck ?? null,
    unfinishedExam: fileConfig.unfinishedExam ?? presetBase?.unfinishedExam ?? null,
    reminder: fileConfig.reminder ?? presetBase?.reminder ?? null,
    offersClosed: Boolean(fileConfig.offersClosed ?? presetBase?.offersClosed ?? false),
  };
}

/**
 * Produces a deterministic fingerprint string for `applyMode: "on_change"`.
 */
export function computeProfileFingerprint(profile: ResolvedDevExperienceProfile): string {
  return JSON.stringify({
    preset: profile.preset,
    totalXp: profile.totalXp,
    todayXp: profile.todayXp,
    streakDays: profile.streakDays,
    streakEndedDaysAgo: profile.streakEndedDaysAgo,
    scriptPhase: profile.scriptPhase,
    chapters: profile.chapters,
    passedPhaseExams: profile.passedPhaseExams,
    onboardingCompleted: profile.onboardingCompleted,
    welcomeBackPending: profile.welcomeBackPending,
    reviewDue: profile.reviewDue,
    srsWordGroups: profile.srsWordGroups,
    skippedCheck: profile.skippedCheck,
    unfinishedExam: profile.unfinishedExam,
    reminder: profile.reminder,
    offersClosed: profile.offersClosed,
  });
}
