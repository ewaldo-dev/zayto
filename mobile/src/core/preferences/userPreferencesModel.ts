import type { SpeakingMode } from "../../db/schema";
import { DEFAULT_EXAM_LEVEL, type ExamLevel, isExamLevel } from "../config/examLevelOptions";
import { DEFAULT_SOUND_EFFECTS_ENABLED } from "../config/feedbackDefaults";

export type ScriptDisplayMode = "dual" | "serto_only" | "latin_only";
export type DictionarySortMode = "curriculum" | "az_nl" | "az_surayt";
export type DictionaryFilter = "all" | "learned";
export type ScriptSpeakingMode = SpeakingMode;
export type DailyGoal = "calm" | "regular" | "intensive";
/** What the learner wants to be able to do; only a path with the script beside it uses this. */
export type LearningGoal = "speak" | "read_write";

export interface UserPreferences {
  scriptMode: ScriptDisplayMode;
  reviewSilentMode: boolean;
  scriptAutoPlayAudio: boolean;
  scriptSpeakingMode: ScriptSpeakingMode;
  dictionarySortMode: DictionarySortMode;
  dictionaryFilter: DictionaryFilter;
  dailyGoal: DailyGoal;
  examLevel: ExamLevel;
  /** Short tones for answers and finished sessions; never the pronunciation audio. */
  soundEffects: boolean;
  haptics: boolean;
  /** Ordinary lessons may ask up to two words of skipped chapters (ADR-025). */
  skippedWordCheck: boolean;
  learningGoal: LearningGoal;
}

export interface ResolvedInitialUserPreferences {
  preferences: UserPreferences;
  shouldPersistMigrated: boolean;
}

export const USER_PREFERENCES_META_KEY = "user_preferences";
export const ONBOARDING_PREFS_META_KEY = "user_onboarding_prefs";

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  scriptMode: "dual",
  reviewSilentMode: false,
  scriptAutoPlayAudio: false,
  scriptSpeakingMode: "all",
  dictionarySortMode: "curriculum",
  dictionaryFilter: "all",
  dailyGoal: "calm",
  examLevel: DEFAULT_EXAM_LEVEL,
  soundEffects: DEFAULT_SOUND_EFFECTS_ENABLED,
  haptics: true,
  skippedWordCheck: true,
  learningGoal: "speak",
};

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isScriptDisplayMode(value: unknown): value is ScriptDisplayMode {
  return value === "dual" || value === "serto_only" || value === "latin_only";
}

function isDictionarySortMode(value: unknown): value is DictionarySortMode {
  return value === "curriculum" || value === "az_nl" || value === "az_surayt";
}

function isDictionaryFilter(value: unknown): value is DictionaryFilter {
  return value === "all" || value === "learned";
}

function isScriptSpeakingMode(value: unknown): value is ScriptSpeakingMode {
  return value === "all" || value === "focus" || value === "silent";
}

export function isDailyGoal(value: unknown): value is DailyGoal {
  return value === "calm" || value === "regular" || value === "intensive";
}

function isLearningGoal(value: unknown): value is LearningGoal {
  return value === "speak" || value === "read_write";
}

function parseJsonObject(raw: string | undefined): Record<string, unknown> | null {
  if (raw === undefined) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function defaultResolvedPreferences(): ResolvedInitialUserPreferences {
  return {
    preferences: { ...DEFAULT_USER_PREFERENCES },
    shouldPersistMigrated: false,
  };
}

/**
 * Coerces parsed JSON into complete preferences, ignoring invalid or missing fields.
 */
export function coerceUserPreferences(value: unknown): UserPreferences {
  const preferences: UserPreferences = { ...DEFAULT_USER_PREFERENCES };
  if (!isPlainObject(value)) return preferences;

  if (isScriptDisplayMode(value.scriptMode)) {
    preferences.scriptMode = value.scriptMode;
  }
  if (typeof value.reviewSilentMode === "boolean") {
    preferences.reviewSilentMode = value.reviewSilentMode;
  }
  if (typeof value.scriptAutoPlayAudio === "boolean") {
    preferences.scriptAutoPlayAudio = value.scriptAutoPlayAudio;
  }
  if (isScriptSpeakingMode(value.scriptSpeakingMode)) {
    preferences.scriptSpeakingMode = value.scriptSpeakingMode;
  }
  if (isDictionarySortMode(value.dictionarySortMode)) {
    preferences.dictionarySortMode = value.dictionarySortMode;
  }
  if (isDictionaryFilter(value.dictionaryFilter)) {
    preferences.dictionaryFilter = value.dictionaryFilter;
  }
  if (isDailyGoal(value.dailyGoal)) {
    preferences.dailyGoal = value.dailyGoal;
  }
  if (isExamLevel(value.examLevel)) {
    preferences.examLevel = value.examLevel;
  }
  if (typeof value.soundEffects === "boolean") {
    preferences.soundEffects = value.soundEffects;
  }
  if (typeof value.haptics === "boolean") {
    preferences.haptics = value.haptics;
  }
  if (typeof value.skippedWordCheck === "boolean") {
    preferences.skippedWordCheck = value.skippedWordCheck;
  }
  if (isLearningGoal(value.learningGoal)) {
    preferences.learningGoal = value.learningGoal;
  }

  return preferences;
}

function resolveLegacyPreferences(record: Record<string, unknown>): ResolvedInitialUserPreferences {
  const autoPlay = record.scriptAutoPlayAudio;
  const rawSpeakingMode = record.scriptSpeakingMode;
  const speakingEnabled = record.scriptSpeakingEnabled;
  const isHeritageProfile = record.learnerProfile === "heritage";

  const hasLegacyFields =
    typeof autoPlay === "boolean" ||
    isScriptSpeakingMode(rawSpeakingMode) ||
    typeof speakingEnabled === "boolean" ||
    isHeritageProfile;
  if (!hasLegacyFields) return defaultResolvedPreferences();

  const preferences: UserPreferences = { ...DEFAULT_USER_PREFERENCES };
  if (typeof autoPlay === "boolean") preferences.scriptAutoPlayAudio = autoPlay;
  if (isScriptSpeakingMode(rawSpeakingMode)) {
    preferences.scriptSpeakingMode = rawSpeakingMode;
  } else if (typeof speakingEnabled === "boolean") {
    preferences.scriptSpeakingMode = speakingEnabled ? "all" : "silent";
  } else if (isHeritageProfile) {
    preferences.scriptSpeakingMode = "silent";
  }

  return { preferences, shouldPersistMigrated: true };
}

/**
 * Resolves initial preferences from the new meta row, falling back to legacy
 * onboarding fields only when the new row does not exist at all.
 */
export function resolveInitialUserPreferences(
  rawNew: string | undefined,
  rawLegacy: string | undefined
): ResolvedInitialUserPreferences {
  if (rawNew !== undefined) {
    const parsed = parseJsonObject(rawNew);
    if (!parsed) return defaultResolvedPreferences();
    return { preferences: coerceUserPreferences(parsed), shouldPersistMigrated: false };
  }

  const legacy = parseJsonObject(rawLegacy);
  if (!legacy) return defaultResolvedPreferences();
  return resolveLegacyPreferences(legacy);
}

/**
 * Applies a validated patch to current preferences without mutating the input.
 * Selecting a non-silent speaking mode clears reviewSilentMode unless the patch
 * sets reviewSilentMode explicitly. Enabling autoplay leaves silent mode alone.
 */
export function applyUserPreferencesPatch(
  current: UserPreferences,
  patch: Partial<UserPreferences>
): UserPreferences {
  const next: UserPreferences = { ...current };
  if (!isPlainObject(patch)) return next;

  if (isScriptDisplayMode(patch.scriptMode)) {
    next.scriptMode = patch.scriptMode;
  }
  if (typeof patch.reviewSilentMode === "boolean") {
    next.reviewSilentMode = patch.reviewSilentMode;
  }
  if (typeof patch.scriptAutoPlayAudio === "boolean") {
    next.scriptAutoPlayAudio = patch.scriptAutoPlayAudio;
  }
  if (isScriptSpeakingMode(patch.scriptSpeakingMode)) {
    next.scriptSpeakingMode = patch.scriptSpeakingMode;
    if (patch.scriptSpeakingMode !== "silent" && patch.reviewSilentMode === undefined) {
      next.reviewSilentMode = false;
    }
  }
  if (isDictionarySortMode(patch.dictionarySortMode)) {
    next.dictionarySortMode = patch.dictionarySortMode;
  }
  if (isDictionaryFilter(patch.dictionaryFilter)) {
    next.dictionaryFilter = patch.dictionaryFilter;
  }
  if (isDailyGoal(patch.dailyGoal)) {
    next.dailyGoal = patch.dailyGoal;
  }
  if (isExamLevel(patch.examLevel)) {
    next.examLevel = patch.examLevel;
  }
  if (typeof patch.soundEffects === "boolean") {
    next.soundEffects = patch.soundEffects;
  }
  if (typeof patch.haptics === "boolean") {
    next.haptics = patch.haptics;
  }
  if (typeof patch.skippedWordCheck === "boolean") {
    next.skippedWordCheck = patch.skippedWordCheck;
  }
  if (isLearningGoal(patch.learningGoal)) {
    next.learningGoal = patch.learningGoal;
  }

  return next;
}

/**
 * Preferences row after importing a progress file. The file decides, but sound and haptics belong
 * to this device, and a file without a daily goal or exam level keeps the one chosen here.
 */
export function mergeImportedUserPreferencesJson(
  localRaw: string | undefined,
  fileRaw: string
): string {
  const local = coerceUserPreferences(parseJsonObject(localRaw));
  const file = parseJsonObject(fileRaw);
  if (!file) return JSON.stringify(local);
  return JSON.stringify({
    ...coerceUserPreferences(file),
    dailyGoal: isDailyGoal(file.dailyGoal) ? file.dailyGoal : local.dailyGoal,
    examLevel: isExamLevel(file.examLevel) ? file.examLevel : local.examLevel,
    learningGoal: isLearningGoal(file.learningGoal) ? file.learningGoal : local.learningGoal,
    soundEffects: local.soundEffects,
    haptics: local.haptics,
  });
}
