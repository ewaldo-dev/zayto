import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { DEV_PRESET_NAMES, DevStartupConfig, isDevPresetName } from "../../../src/dev/devPresets";
import { getLevelProgress, totalXpForLevel } from "../../../src/engine/levels";

describe("resolveDevExperienceConfig", () => {
  const baseDisabled: DevStartupConfig = {
    enabled: false,
    applyMode: "on_change",
  };

  test("stays disabled by default when neither config nor env enables it", () => {
    const profile = resolveDevExperienceConfig(baseDisabled, {});
    expect(profile.enabled).toBe(false);
    expect(profile.applyMode).toBe("on_change");
    expect(profile.totalXp).toBe(0);
    expect(profile.chapters).toEqual({});
    expect(profile.passedPhaseExams).toEqual([]);
  });

  test("expands presets cleanly", () => {
    const profile = resolveDevExperienceConfig({ enabled: true, preset: "phase_1_done" }, {});
    expect(profile.enabled).toBe(true);
    expect(profile.preset).toBe("phase_1_done");
    expect(profile.totalXp).toBe(totalXpForLevel(5));
    expect(profile.streakDays).toBe(7);
    expect(profile.scriptPhase.completedIds).toHaveLength(6);
    expect(profile.scriptPhase.skipped).toBe(false);
    expect(profile.scriptPhase.examState).toBe("passed");
    expect(profile.scriptPhase.mastery).toBe("review");
    expect(profile.chapters).toEqual({
      1: "passed",
      2: "passed",
      3: "passed",
      4: "passed",
    });
    expect(profile.passedPhaseExams).toEqual([1]);

    const beginner = resolveDevExperienceConfig({ enabled: true, preset: "beginner" }, {});
    expect(beginner.totalXp).toBe(120);
    expect(beginner.streakDays).toBe(2);
    expect(beginner.scriptPhase).toEqual({
      completedIds: ["script_01_letters_a", "script_02_letters_b"],
      skipped: false,
      examState: "not_taken",
      mastery: "learning",
    });
    expect(beginner.chapters).toEqual({});
    expect(beginner.passedPhaseExams).toEqual([]);

    const scriptJoiningReady = resolveDevExperienceConfig(
      { enabled: true, preset: "script_joining_ready" },
      {}
    );
    expect(scriptJoiningReady.totalXp).toBe(180);
    expect(scriptJoiningReady.streakDays).toBe(3);
    expect(scriptJoiningReady.scriptPhase).toEqual({
      completedIds: ["script_01_letters_a", "script_02_letters_b", "script_03_letters_c"],
      skipped: false,
      examState: "not_taken",
      mastery: "learning",
    });
    expect(scriptJoiningReady.chapters).toEqual({});
    expect(scriptJoiningReady.passedPhaseExams).toEqual([]);

    const scriptExamReady = resolveDevExperienceConfig(
      { enabled: true, preset: "script_exam_ready" },
      {}
    );
    expect(scriptExamReady.scriptPhase.completedIds).toHaveLength(6);
    expect(scriptExamReady.scriptPhase.examState).toBe("not_taken");
    expect(scriptExamReady.scriptPhase.mastery).toBe("learning");
    expect(scriptExamReady.chapters).toEqual({});

    const scriptRemediation = resolveDevExperienceConfig(
      { enabled: true, preset: "script_remediation" },
      {}
    );
    expect(scriptRemediation.scriptPhase.completedIds).toHaveLength(6);
    expect(scriptRemediation.scriptPhase.examState).toBe("needs_remediation");
    expect(scriptRemediation.scriptPhase.mastery).toBe("learning");
    expect(scriptRemediation.chapters).toEqual({});

    const scriptDone = resolveDevExperienceConfig({ enabled: true, preset: "script_done" }, {});
    expect(scriptDone.scriptPhase.completedIds).toHaveLength(6);
    expect(scriptDone.scriptPhase.examState).toBe("passed");
    expect(scriptDone.scriptPhase.mastery).toBe("review");
    expect(scriptDone.chapters).toEqual({});

    const levelUpReady = resolveDevExperienceConfig(
      { enabled: true, preset: "level_up_ready" },
      {}
    );
    expect(levelUpReady.totalXp).toBe(totalXpForLevel(2) - 5);
    expect(levelUpReady.todayXp).toBe(40);
    expect(levelUpReady.streakDays).toBe(3);
    expect(levelUpReady.scriptPhase).toEqual({
      completedIds: ["script_01_letters_a", "script_02_letters_b"],
      skipped: false,
      examState: "not_taken",
      mastery: "learning",
    });
    const beforeLevelUp = getLevelProgress(levelUpReady.totalXp);
    expect(beforeLevelUp.level).toBe(1);
    expect(beforeLevelUp.xpRemaining).toBe(5);
    expect(getLevelProgress(levelUpReady.totalXp + 5).level).toBe(2);

    const scriptSkippedMidPhase1 = resolveDevExperienceConfig(
      { enabled: true, preset: "script_skipped_mid_phase_1" },
      {}
    );
    expect(scriptSkippedMidPhase1.totalXp).toBe(totalXpForLevel(3));
    expect(scriptSkippedMidPhase1.todayXp).toBe(55);
    expect(scriptSkippedMidPhase1.streakDays).toBe(5);
    expect(scriptSkippedMidPhase1.scriptPhase).toEqual({
      completedIds: [],
      skipped: true,
      examState: "passed",
      mastery: "review",
    });
    expect(scriptSkippedMidPhase1.chapters).toEqual({
      1: "passed",
      2: "passed",
      3: "in_progress",
    });
    expect(scriptSkippedMidPhase1.passedPhaseExams).toEqual([]);

    const baytoLeakTest = resolveDevExperienceConfig(
      { enabled: true, preset: "p1_bayto_leak_test" },
      {}
    );
    expect(baytoLeakTest.totalXp).toBe(totalXpForLevel(4));
    expect(baytoLeakTest.todayXp).toBe(60);
    expect(baytoLeakTest.streakDays).toBe(5);
    expect(baytoLeakTest.scriptPhase.examState).toBe("passed");
    expect(baytoLeakTest.chapters).toEqual({
      1: "passed",
      2: "passed",
      3: "passed",
      98: "passed",
    });
    expect(baytoLeakTest.passedPhaseExams).toEqual([]);
    expect(computeProfileFingerprint(baytoLeakTest)).not.toBe(
      computeProfileFingerprint(scriptDone)
    );

    const sentenceRtlTest = resolveDevExperienceConfig(
      { enabled: true, preset: "sentence_rtl_test" },
      {}
    );
    expect(sentenceRtlTest.totalXp).toBe(totalXpForLevel(5));
    expect(sentenceRtlTest.todayXp).toBe(65);
    expect(sentenceRtlTest.streakDays).toBe(7);
    expect(sentenceRtlTest.scriptPhase.completedIds).toHaveLength(6);
    expect(sentenceRtlTest.scriptPhase.examState).toBe("passed");
    expect(sentenceRtlTest.chapters).toEqual({
      1: "passed",
      2: "passed",
      3: "passed",
      4: "passed",
      5: "in_progress",
    });
    expect(sentenceRtlTest.passedPhaseExams).toEqual([1]);

    const phase2Done = resolveDevExperienceConfig({ enabled: true, preset: "phase_2_done" }, {});
    expect(phase2Done.totalXp).toBe(totalXpForLevel(7));
    expect(phase2Done.streakDays).toBe(10);
    expect(phase2Done.scriptPhase.examState).toBe("passed");
    expect(Object.keys(phase2Done.chapters)).toHaveLength(8);
    expect(phase2Done.chapters[8]).toBe("passed");
    expect(phase2Done.passedPhaseExams).toEqual([1, 2]);

    const part2Done = resolveDevExperienceConfig({ enabled: true, preset: "part_2_done" }, {});
    expect(part2Done.totalXp).toBe(totalXpForLevel(12));
    expect(part2Done.streakDays).toBe(18);
    expect(part2Done.scriptPhase.examState).toBe("passed");
    expect(Object.keys(part2Done.chapters)).toHaveLength(34);
    expect(part2Done.chapters[34]).toBe("passed");
    expect(part2Done.chapters[35]).toBeUndefined();
    expect(part2Done.passedPhaseExams).toEqual([1, 2, 3, 4, 5, 6, 7]);

    const storyStress = resolveDevExperienceConfig(
      { enabled: true, preset: "story_stress_test" },
      {}
    );
    expect(storyStress.totalXp).toBe(totalXpForLevel(11));
    expect(storyStress.todayXp).toBe(0);
    expect(storyStress.streakDays).toBe(0);
    expect(storyStress.scriptPhase.completedIds).toHaveLength(6);
    expect(storyStress.scriptPhase.examState).toBe("passed");
    expect(Object.keys(storyStress.chapters)).toHaveLength(34);
    expect(storyStress.chapters[34]).toBe("passed");
    expect(storyStress.chapters[35]).toBeUndefined();
    expect(storyStress.passedPhaseExams).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(computeProfileFingerprint(storyStress)).not.toBe(computeProfileFingerprint(part2Done));

    const almostDone = resolveDevExperienceConfig({ enabled: true, preset: "almost_done" }, {});
    expect(almostDone.totalXp).toBe(totalXpForLevel(15));
    expect(almostDone.streakDays).toBe(25);
    expect(almostDone.scriptPhase.examState).toBe("passed");
    expect(almostDone.scriptPhase.mastery).toBe("mastered");
    expect(almostDone.chapters[44]).toBe("passed");
    expect(almostDone.chapters[45]).toBe("ready_for_exam");
    expect(almostDone.passedPhaseExams).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  test("applies precedence: env > fileConfig > preset", () => {
    const fileConfig: DevStartupConfig = {
      enabled: true,
      preset: "phase_1_done",
      level: 8,
      streakDays: 10,
      chapters: { 5: "in_progress" },
    };

    const profile = resolveDevExperienceConfig(fileConfig, {
      EXPO_PUBLIC_DEV_APPLY_MODE: "always",
      EXPO_PUBLIC_DEV_LEVEL: "12",
      EXPO_PUBLIC_DEV_STREAK_DAYS: "20",
      EXPO_PUBLIC_DEV_SCRIPT_LESSONS: "skip",
      EXPO_PUBLIC_DEV_COMPLETED_THROUGH_CHAPTER: "8",
      EXPO_PUBLIC_DEV_CHAPTER_STATES: "9:ready_for_exam,10:needs_remediation",
    });

    expect(profile.applyMode).toBe("always");
    expect(profile.totalXp).toBe(totalXpForLevel(12));
    expect(profile.streakDays).toBe(20);
    expect(profile.scriptPhase).toEqual({
      completedIds: [],
      skipped: true,
      examState: "passed",
      mastery: "review",
    });
    expect(profile.chapters[1]).toBe("passed");
    expect(profile.chapters[8]).toBe("passed");
    expect(profile.chapters[9]).toBe("ready_for_exam");
    expect(profile.chapters[10]).toBe("needs_remediation");
    // Auto-derived from chapters 1..8 being passed -> Phases 1 and 2
    expect(profile.passedPhaseExams).toEqual([1, 2]);
  });

  test("prefers EXPO_PUBLIC_DEV_TOTAL_XP over EXPO_PUBLIC_DEV_LEVEL", () => {
    const profile = resolveDevExperienceConfig(baseDisabled, {
      EXPO_PUBLIC_DEV_SEED_ENABLED: "true",
      EXPO_PUBLIC_DEV_LEVEL: "10",
      EXPO_PUBLIC_DEV_TOTAL_XP: "777",
      EXPO_PUBLIC_DEV_TODAY_XP: "900",
    });

    expect(profile.enabled).toBe(true);
    expect(profile.totalXp).toBe(777);
    // todayXp is clamped to totalXp
    expect(profile.todayXp).toBe(777);
  });

  test("parses script lesson counts and comma-separated orders/IDs", () => {
    const firstThree = resolveDevExperienceConfig(baseDisabled, {
      EXPO_PUBLIC_DEV_SEED_ENABLED: "1",
      EXPO_PUBLIC_DEV_SCRIPT_LESSONS: "3",
    });
    expect(firstThree.scriptPhase.completedIds).toEqual([
      "script_01_letters_a",
      "script_02_letters_b",
      "script_03_letters_c",
    ]);

    const cherryPicked = resolveDevExperienceConfig(baseDisabled, {
      EXPO_PUBLIC_DEV_SEED_ENABLED: "1",
      EXPO_PUBLIC_DEV_SCRIPT_LESSONS: "1,script_05_vowels_zowe",
    });
    expect(cherryPicked.scriptPhase.completedIds).toEqual([
      "script_01_letters_a",
      "script_05_vowels_zowe",
    ]);
    expect(cherryPicked.scriptPhase.examState).toBe("not_taken");
    expect(cherryPicked.scriptPhase.mastery).toBe("learning");

    const envExamOverride = resolveDevExperienceConfig(baseDisabled, {
      EXPO_PUBLIC_DEV_SEED_ENABLED: "1",
      EXPO_PUBLIC_DEV_SCRIPT_LESSONS: "ready_for_exam",
      EXPO_PUBLIC_DEV_SCRIPT_EXAM: "needs_remediation",
    });
    expect(envExamOverride.scriptPhase.completedIds).toHaveLength(6);
    expect(envExamOverride.scriptPhase.examState).toBe("needs_remediation");
  });

  test("expands review_due, chapter_3_exam_ready, and fresh_onboarded presets", () => {
    const midPhase1 = resolveDevExperienceConfig({ enabled: true, preset: "mid_phase_1" }, {});
    const reviewDue = resolveDevExperienceConfig({ enabled: true, preset: "review_due" }, {});

    expect(reviewDue.totalXp).toBe(midPhase1.totalXp);
    expect(reviewDue.todayXp).toBe(midPhase1.todayXp);
    expect(reviewDue.streakDays).toBe(midPhase1.streakDays);
    expect(reviewDue.scriptPhase).toEqual(midPhase1.scriptPhase);
    expect(reviewDue.chapters).toEqual(midPhase1.chapters);
    expect(reviewDue.passedPhaseExams).toEqual(midPhase1.passedPhaseExams);
    expect(reviewDue.reviewDue).toEqual({
      dueWordCount: 8,
      struggleWordCount: 2,
      missedTodayCount: 0,
      listeningPassed: true,
    });
    expect(midPhase1.reviewDue).toEqual({
      dueWordCount: 0,
      struggleWordCount: 0,
      missedTodayCount: 0,
      listeningPassed: false,
    });
    expect(computeProfileFingerprint(reviewDue)).not.toBe(computeProfileFingerprint(midPhase1));

    const examReady = resolveDevExperienceConfig(
      { enabled: true, preset: "chapter_3_exam_ready" },
      {}
    );
    expect(examReady.totalXp).toBe(totalXpForLevel(3));
    expect(examReady.todayXp).toBe(55);
    expect(examReady.streakDays).toBe(5);
    expect(examReady.scriptPhase.examState).toBe("passed");
    expect(examReady.chapters).toEqual({ 1: "passed", 2: "passed", 3: "ready_for_exam" });
    expect(examReady.passedPhaseExams).toEqual([]);
    expect(examReady.onboardingCompleted).toBe(false);

    const freshOnboarded = resolveDevExperienceConfig(
      { enabled: true, preset: "fresh_onboarded" },
      {}
    );
    expect(freshOnboarded.totalXp).toBe(0);
    expect(freshOnboarded.streakDays).toBe(0);
    expect(freshOnboarded.scriptPhase).toEqual({
      completedIds: [],
      skipped: false,
      examState: "not_taken",
      mastery: "none",
    });
    expect(freshOnboarded.chapters).toEqual({});
    expect(freshOnboarded.onboardingCompleted).toBe(true);
  });

  test("clamps reviewDue counts and lets file config override a preset", () => {
    const profile = resolveDevExperienceConfig(
      {
        enabled: true,
        preset: "mid_phase_1",
        reviewDue: { dueWordCount: 4, struggleWordCount: 9 },
      },
      {}
    );
    expect(profile.reviewDue).toEqual({
      dueWordCount: 4,
      struggleWordCount: 4,
      missedTodayCount: 0,
      listeningPassed: false,
    });
  });

  test("takes word groups from a preset or file config and tracks them in the fingerprint", () => {
    const resolve = (config: DevStartupConfig) => resolveDevExperienceConfig(config, {});
    const backlog = resolve({ enabled: true, preset: "srs_backlog" });
    const custom = resolve({
      enabled: true,
      preset: "srs_backlog",
      srsWordGroups: [{ count: 1, stability: 5, answeredDaysAgo: 5, pillars: ["vocabulary"] }],
    });

    expect(resolve({ enabled: true, preset: "mid_phase_1" }).srsWordGroups).toEqual([]);
    expect(backlog.srsWordGroups).toHaveLength(5);
    expect(custom.srsWordGroups).toHaveLength(1);
    expect(computeProfileFingerprint(custom)).not.toBe(computeProfileFingerprint(backlog));
  });

  test("computes identical fingerprints for equivalent profiles and different ones on changes", () => {
    const a = resolveDevExperienceConfig({ enabled: true, preset: "mid_phase_1" }, {});
    const b = resolveDevExperienceConfig(
      { enabled: false },
      { EXPO_PUBLIC_DEV_SEED_ENABLED: "true", EXPO_PUBLIC_DEV_PRESET: "mid_phase_1" }
    );
    const c = resolveDevExperienceConfig({ enabled: true, preset: "mid_phase_1", level: 7 }, {});

    expect(computeProfileFingerprint(a)).toBe(computeProfileFingerprint(b));
    expect(computeProfileFingerprint(a)).not.toBe(computeProfileFingerprint(c));
  });

  test("resolves onboardingMicMode with env precedence and safe system default", () => {
    const defaultProfile = resolveDevExperienceConfig({ enabled: true, preset: "fresh" }, {});
    expect(defaultProfile.onboardingMicMode).toBe("system");

    const fileOverride = resolveDevExperienceConfig(
      { enabled: true, preset: "fresh", onboardingMicMode: "force_idle" },
      {}
    );
    expect(fileOverride.onboardingMicMode).toBe("force_idle");

    const envOverride = resolveDevExperienceConfig(
      { enabled: true, preset: "fresh", onboardingMicMode: "force_idle" },
      { EXPO_PUBLIC_DEV_MIC_MODE: "denied" }
    );
    expect(envOverride.onboardingMicMode).toBe("denied");

    const invalidEnv = resolveDevExperienceConfig(
      { enabled: true, preset: "fresh", onboardingMicMode: "granted" },
      { EXPO_PUBLIC_DEV_MIC_MODE: "unknown_value" }
    );
    expect(invalidEnv.onboardingMicMode).toBe("granted");
  });

  test("resolves welcomeBack presets and includes welcomeBackPending in fingerprint", () => {
    const wbScript = resolveDevExperienceConfig(
      { enabled: true, preset: "welcome_back_script" },
      {}
    );
    expect(wbScript.welcomeBackPending).toBe(true);
    expect(wbScript.streakDays).toBe(0);
    expect(wbScript.todayXp).toBe(0);
    expect(wbScript.scriptPhase.completedIds).toHaveLength(3);

    const wbChapter = resolveDevExperienceConfig(
      { enabled: true, preset: "welcome_back_chapter" },
      {}
    );
    expect(wbChapter.welcomeBackPending).toBe(true);
    expect(wbChapter.streakDays).toBe(5);
    expect(wbChapter.chapters[3]).toBe("in_progress");

    const wbComplete = resolveDevExperienceConfig(
      { enabled: true, preset: "welcome_back_complete" },
      {}
    );
    expect(wbComplete.welcomeBackPending).toBe(true);
    expect(wbComplete.streakDays).toBe(0);
    expect(wbComplete.chapters[34]).toBe("passed");

    const withoutFlag = resolveDevExperienceConfig(
      { enabled: true, preset: "welcome_back_chapter", welcomeBackPending: false },
      {}
    );
    expect(withoutFlag.welcomeBackPending).toBe(false);
    expect(computeProfileFingerprint(wbChapter)).not.toBe(computeProfileFingerprint(withoutFlag));
  });

  test("resolves the reminder choice and includes it in the fingerprint", () => {
    const evening = resolveDevExperienceConfig({ enabled: true, preset: "reminder_script" }, {});
    const sunday = resolveDevExperienceConfig(
      { enabled: true, preset: "reminder_script", reminder: { preset: "sunday" } },
      {}
    );
    expect(evening.reminder).toEqual({ preset: "evening" });
    expect(sunday.reminder).toEqual({ preset: "sunday" });
    expect(computeProfileFingerprint(evening)).not.toBe(computeProfileFingerprint(sunday));
    expect(
      resolveDevExperienceConfig({ enabled: true, preset: "beginner" }, {}).reminder
    ).toBeNull();
  });

  test.each(DEV_PRESET_NAMES)("resolves registered preset %s with valid invariants", (name) => {
    const profile = resolveDevExperienceConfig({ enabled: true, preset: name }, {});
    expect(profile.enabled).toBe(true);
    expect(profile.preset).toBe(name);
    expect(profile.totalXp).toBeGreaterThanOrEqual(0);
    expect(profile.todayXp).toBeGreaterThanOrEqual(0);
    expect(profile.todayXp).toBeLessThanOrEqual(profile.totalXp);
    expect(profile.streakDays).toBeGreaterThanOrEqual(0);
    expect(computeProfileFingerprint(profile).length).toBeGreaterThan(0);
  });

  test("applies a streak preset from the environment and tracks its end and closed offers", () => {
    const env = {
      EXPO_PUBLIC_DEV_SEED_ENABLED: "true",
      EXPO_PUBLIC_DEV_PRESET: "streak_rest_day",
      EXPO_PUBLIC_DEV_APPLY_MODE: "always",
    };
    const profile = resolveDevExperienceConfig(baseDisabled, env);
    expect(profile).toMatchObject({
      enabled: true,
      applyMode: "always",
      streakDays: 5,
      streakEndedDaysAgo: 2,
      todayXp: 0,
      offersClosed: true,
    });
    const fingerprint = computeProfileFingerprint(profile);
    for (const change of [{ streakEndedDaysAgo: 1 }, { offersClosed: false }]) {
      const other = resolveDevExperienceConfig({ ...baseDisabled, ...change }, env);
      expect(computeProfileFingerprint(other)).not.toBe(fingerprint);
    }
  });

  test("rejects prototype keys and unknown preset names safely as a full no-op", () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    for (const candidate of ["__proto__", "constructor", "toString", "valueOf", "nonexistent"]) {
      expect(isDevPresetName(candidate)).toBe(false);
      const profile = resolveDevExperienceConfig(baseDisabled, {
        EXPO_PUBLIC_DEV_SEED_ENABLED: "true",
        EXPO_PUBLIC_DEV_PRESET: candidate,
        EXPO_PUBLIC_DEV_LEVEL: "9",
      });
      expect(profile.enabled).toBe(false);
      expect(profile.preset).toBeNull();
    }
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  test("honors presetBase.onboardingMicMode, clamps todayXp to 0 when streak is 0, and rejects malformed env ints", () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    const profile = resolveDevExperienceConfig(
      { enabled: true, preset: "fresh", streakDays: 0, totalXp: 200, todayXp: 50 },
      {
        EXPO_PUBLIC_DEV_LEVEL: "5abc",
        EXPO_PUBLIC_DEV_SCRIPT_LESSONS: "ready_for_exma",
      }
    );
    expect(profile.todayXp).toBe(0);
    expect(profile.totalXp).toBe(200);
    expect(profile.scriptPhase.completedIds).toEqual([]);
    warnSpy.mockRestore();
  });

  test("populates full script targets when EXPO_PUBLIC_DEV_SCRIPT_EXAM=needs_remediation on fresh", () => {
    const profile = resolveDevExperienceConfig(
      { enabled: true, preset: "fresh" },
      { EXPO_PUBLIC_DEV_SCRIPT_EXAM: "needs_remediation" }
    );
    expect(profile.scriptPhase.completedIds.length).toBe(6);
    expect(profile.scriptPhase.examState).toBe("needs_remediation");
    expect(profile.scriptPhase.mastery).toBe("learning");
  });

  test("ignores empty EXPO_PUBLIC_DEV_PASSED_PHASES and clears only on explicit none", () => {
    const withEmptyEnv = resolveDevExperienceConfig(
      { enabled: true, preset: "phase_1_done" },
      { EXPO_PUBLIC_DEV_PASSED_PHASES: "   " }
    );
    expect(withEmptyEnv.passedPhaseExams).toEqual([1]);

    const withNoneEnv = resolveDevExperienceConfig(
      { enabled: true, preset: "phase_1_done" },
      { EXPO_PUBLIC_DEV_PASSED_PHASES: "none" }
    );
    expect(withNoneEnv.passedPhaseExams).toEqual([]);
  });

  test("re-derives passedPhaseExams when fileConfig.completedThroughChapter overrides preset", () => {
    const profile = resolveDevExperienceConfig(
      { enabled: true, preset: "phase_1_done", completedThroughChapter: 2 },
      {}
    );
    expect(profile.chapters).toEqual({ 1: "passed", 2: "passed" });
    expect(profile.passedPhaseExams).toEqual([]);
  });
});
