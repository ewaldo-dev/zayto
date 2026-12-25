import { DevExperienceConfig } from "./devProfileTypes";

/**
 * Developer-only startup experience profile (executed strictly in `__DEV__`).
 *
 * Set `enabled: true` here, or configure via `mobile/.env.local` using `EXPO_PUBLIC_DEV_*`
 * environment variables (see `mobile/.env.example`). Environment variables override values here.
 *
 * Available presets:
 *   - "fresh"              : Level 1, 0 XP, 0 streak, nothing started
 *   - "beginner"             : Level 2, 120 XP, 2d streak, 2/6 script lessons (15 base letters in SRS), Part 2 locked
 *   - "script_joining_ready" : Level 2, 180 XP, 3d streak, 3/6 script lessons done (all 22 base letters), ready for "Letters verbinden" (Lesson 4)
 *   - "script_exam_ready"  : Level 2, 3d streak, 6/6 script lessons done, ready for Fasetoets 1 (Part 2 locked)
 *   - "script_remediation" : Level 2, 3d streak, 6/6 script lessons done, Fasetoets 1 failed (remediation required)
 *   - "script_done"        : Level 2, 3d streak, 6/6 script lessons + Fasetoets 1 passed, Chapter 1 unlocked
 *   - "script_skipped_mid_phase_1" : Level 3, 5d streak, Deel 1 skipped (script skip) + Fasetoets 1 passed, UI Fase 2 halfway (Ch 1-2 passed, Ch 3 in progress)
 *   - "p1_bayto_leak_test" : Level 4, 5d streak, Script + Ch 1-3 + parked Ch 98 (lesson_01_olafbeth-1, includes plan) passed, Ch 4 (lesson_06_bayto) unlocked
 *   - "sentence_rtl_test"  : Level 5, 7d streak, Script + Ch 1-4 + Phase 1 passed, Ch 5 (lesson_03b_voorstellen) in progress for RTL sentence_build testing
 *   - "mid_phase_1"        : Level 3, 5d streak, Script + Chapters 1-2 passed, Chapter 3 in progress
 *   - "phase_1_done"       : Level 5, 7d streak, Deel 1 + UI Fase 2 (Basis, Ch 1-4) passed, UI Fase 3 unlocked
 *   - "phase_2_done"       : Level 7, 10d streak, Deel 1 + UI Fases 2-3 (Ch 1-8) passed, UI Fase 4 unlocked
 *   - "mid_course"         : Level 9, 14d streak, Deel 1 + UI Fases 2-4 (Ch 1-12) passed, Ch 13 ready
 *   - "story_stress_test"  : Level 11, 0d streak, 0 XP today (tests daily_activity UPSERT), Script + Ch 1-34 passed, story_16_tlobo-w-gworo (33 sents) unlocked
 *   - "part_2_done"        : Level 12, 18d streak, Deel 1 + full Deel 2 (Basiscursus, Ch 1-34, Fases 2-8) passed, Deel 3 unlocked
 *   - "almost_done"        : Level 15, 25d streak, Script mastered + Chapters 1-44 + Phases 1-8 passed, Chapter 45 ready
 *   - "advanced_all"       : Level 16, 30d streak, Script + all 45 chapters mastered + all phase exams passed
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
export const DEV_STARTUP_CONFIG: DevExperienceConfig = {
  enabled: false,
  applyMode: "on_change", // set to "always" to reset on every reload
  preset: "fresh",
  onboardingMicMode: "system",
};
