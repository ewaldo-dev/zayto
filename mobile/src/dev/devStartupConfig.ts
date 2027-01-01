import { DevStartupConfig } from "./devPresets";

/**
 * Developer-only startup experience profile (executed strictly in `__DEV__`).
 *
 * Set `enabled: true` here, or configure via `mobile/.env.local` using `EXPO_PUBLIC_DEV_*`
 * environment variables (see `mobile/.env.example`). Environment variables override values here.
 *
 * See `buildDevPresets` in `mobile/src/dev/devPresets.ts` for all available presets.
 *
 * Example configurations:
 *
 * 1) Quick preset:
 *    { enabled: true, preset: "phase_1_done" }
 *
 * 2) Granular custom state:
 *    {
 *      enabled: true,
 *      applyMode: "on_change", // or "always" to reset on every reload
 *      level: 8,
 *      streakDays: 10,
 *      scriptPhase: "all",
 *      completedThroughChapter: 6,
 *      chapters: { 7: "in_progress", 8: "ready_for_exam" },
 *      passedPhaseExams: [1],
 *      onboardingMicMode: "force_idle", // "system" | "force_idle" | "granted" | "denied"
 *    }
 *
 * Note: Android and iOS block apps from revoking their own OS microphone permission from JS.
 * To re-trigger the real Android OS microphone popup after granting it once, run:
 *   cd mobile && npm run dev:reset-mic
 */
export const DEV_STARTUP_CONFIG: DevStartupConfig = {
  enabled: false,
  applyMode: "on_change", // set to "always" to reset on every reload
  preset: "fresh",
  onboardingMicMode: "system",
};
