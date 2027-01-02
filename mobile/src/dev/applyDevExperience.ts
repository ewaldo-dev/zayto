import { deleteBackupSnapshotFile } from "../core/backup/progressBackupStorage";
import { hydrateUserPreferencesFromDb } from "../core/preferences/userPreferencesActions";
import { getLevelProgress } from "../engine/levels";
import { SCRIPT_LESSONS } from "../features/alphabet/engine/scriptCurriculum";
import { closeStreakMoment } from "../features/streak-moment/engine/streakMomentEngine";
import { useAppStore } from "../store/useAppStore";
import { computeProfileFingerprint, resolveDevExperienceConfig } from "./devConfigResolver";
import { DevSeedApplySummary, DevSeedRepository } from "./DevSeedRepository";
import { DEV_STARTUP_CONFIG } from "./devStartupConfig";
import { enableRenewedPathPreview, restoreLiveLessons } from "./renewedPathPreview";

const devSeedRepository = new DevSeedRepository();

/**
 * Applies the configured developer experience profile on app startup.
 * Strictly guarded by `__DEV__` so release builds never mutate learner state.
 */
export function applyDevExperienceOnStartup(): DevSeedApplySummary | null {
  if (typeof __DEV__ === "undefined" || !__DEV__) {
    return null;
  }

  // Also without a preset: a preview of an earlier start may still be in the database, and
  // seeding must see the live lessons.
  restoreLiveLessons();

  const profile = resolveDevExperienceConfig(DEV_STARTUP_CONFIG, process.env);
  if (!profile.enabled) {
    return null;
  }

  // The path is set in memory, so every start needs it again, also without new seeding.
  const previewsRenewedPath = profile.preset === "renewed_path";

  const fingerprint = computeProfileFingerprint(profile);
  if (!devSeedRepository.shouldApplyProfile(fingerprint, profile.applyMode)) {
    if (previewsRenewedPath) enableRenewedPathPreview();
    return null;
  }

  // A stale backup snapshot on disk would otherwise be restored over the preset.
  deleteBackupSnapshotFile();
  const summary = devSeedRepository.applyProfile(profile, fingerprint);
  // After seeding, which writes progress on the old chapters.
  if (previewsRenewedPath) enableRenewedPathPreview();
  hydrateUserPreferencesFromDb();
  // Fast Refresh can apply a preset while the store still holds the previous session.
  closeStreakMoment();
  useAppStore.getState().setStreakMoment({ armed: false, earned: false });
  const levelProg = getLevelProgress(summary.totalXp);

  console.info(
    `[DevSeed] Applied profile (preset=${profile.preset ?? "custom"}, mode=${profile.applyMode}, ` +
      `level=${levelProg.level}, xp=${summary.totalXp}, streak=${summary.streakDays}d, ` +
      `script=${summary.scriptPhaseSkipped ? "skipped" : `${summary.scriptLessonsCompleted}/${SCRIPT_LESSONS.length}`}, ` +
      `scriptExam=${summary.scriptExamState}, scriptCards=${summary.seededScriptCardsCount}, ` +
      `chapters=${summary.passedChaptersCount} passed / ${summary.seededChaptersCount} seeded, ` +
      `phases=${summary.passedPhasesCount} passed, ` +
      `due=${summary.reviewDue.dueWordCount}, struggle=${summary.reviewDue.struggleWordCount})`
  );

  return summary;
}
