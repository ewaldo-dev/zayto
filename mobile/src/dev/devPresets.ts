import type { PreviousPath } from "../engine/learningPathDefinition";
import { getLearningPath } from "../engine/learningPathMeta";
import { totalXpForLevel } from "../engine/levels";
import {
  DevChapterTargetState,
  DevExperienceConfig,
  DevPresetConfig,
  DevScriptPhaseConfig,
  DevSrsWordGroup,
} from "./devProfileTypes";

const ALL_WORD_PILLARS: DevSrsWordGroup["pillars"] = ["vocabulary", "serto_reading", "listening"];

function scriptPreset(
  scriptPhase: DevScriptPhaseConfig,
  overrides: DevPresetConfig = {}
): DevPresetConfig {
  return { level: 2, todayXp: 40, streakDays: 3, scriptPhase, ...overrides };
}

function chapterPreset(
  completedThroughChapter: number,
  overrides: DevPresetConfig = {}
): DevPresetConfig {
  return {
    level: 5,
    todayXp: 60,
    streakDays: 5,
    scriptPhase: "all",
    completedThroughChapter,
    ...overrides,
  };
}

function atChapter(
  orderIndex: number,
  state: DevChapterTargetState = "in_progress",
  overrides: DevPresetConfig = {}
): DevPresetConfig {
  const { chapters, ...rest } = overrides;
  return chapterPreset(Math.max(0, orderIndex - 1), {
    ...rest,
    chapters: { [orderIndex]: state, ...chapters },
  });
}

/**
 * Ends before today and has one card ready ("Herhaal 1 kaart" on Start), so one answer opens the
 * streak screen (ZAY-119). No question and no level-up comes first.
 */
function streakPreset(overrides: DevPresetConfig): DevPresetConfig {
  return chapterPreset(1, {
    todayXp: 0,
    reviewDue: { dueWordCount: 1, listeningPassed: true },
    offersClosed: true,
    ...overrides,
  });
}

/** A learner of the path before this one (ADR-029). Without such a path: the same progress on it. */
function previousPathPreset(previousPath: PreviousPath | null): DevPresetConfig {
  const passedChapters = 19;
  const offset = previousPath?.lessonOrderOffset ?? 0;
  return chapterPreset(0, {
    level: 10,
    todayXp: 70,
    streakDays: 12,
    chapters: Object.fromEntries(
      Array.from({ length: passedChapters }, (_, idx) => [offset + idx + 1, "passed"] as const)
    ),
    passedPhaseExams: [1, 2, 3, 4],
  });
}

/**
 * Single source of truth for developer startup presets.
 * Add a new key here and `DevPresetName`, env parsing, and unit invariants update automatically.
 * `passedPhaseExams` is derived automatically from completed chapters unless overridden.
 */
function buildDevPresets() {
  const { phases, previousPath } = getLearningPath();
  const maxActiveChapterOrder = phases[phases.length - 1].maxOrder;
  // By place, because every path has its own phase ids.
  const firstPhaseId = phases[0].id;
  const phaseEndOrder = (place: number) => phases[place - 1].maxOrder;
  const phase1End = phaseEndOrder(1);
  const phase2End = phaseEndOrder(2);
  // A phase ends at chapter 34 on both paths: far into the course.
  const farCourseEnd = phases.find(({ maxOrder }) => maxOrder >= 34)?.maxOrder ?? maxActiveChapterOrder;
  const parkedOffset = previousPath?.lessonOrderOffset ?? 0;

  return {
    // Part 1: Script / alphabet progression
    fresh: { level: 1, totalXp: 0, todayXp: 0, streakDays: 0, scriptPhase: "none" },
    // Fresh install that already passed onboarding + legal consent (no Start-tab redirect).
    fresh_onboarded: {
      level: 1,
      totalXp: 0,
      todayXp: 0,
      streakDays: 0,
      scriptPhase: "none",
      onboardingCompleted: true,
    },
    beginner: scriptPreset({ completedCount: 2 }, { totalXp: 120, todayXp: 35, streakDays: 2 }),
    script_joining_ready: scriptPreset({ completedCount: 3 }, { totalXp: 180 }),
    script_exam_ready: scriptPreset("ready_for_exam"),
    script_remediation: scriptPreset("needs_remediation", { todayXp: 35 }),
    script_done: scriptPreset("all"),

    // Targeted regression & feature presets
    // 5 XP short of Level 2 (Yolufo) so any single correct answer or speaking check triggers the modal.
    level_up_ready: scriptPreset(
      { completedCount: 2 },
      { totalXp: Math.max(0, totalXpForLevel(2) - 5), todayXp: 40, streakDays: 3 }
    ),
    script_skipped_mid_phase_1: atChapter(3, "in_progress", {
      level: 3,
      todayXp: 55,
      scriptPhase: "skip",
    }),
    p1_bayto_leak_test: chapterPreset(3, { level: 4, chapters: { [parkedOffset + 98]: "passed" } }),
    sentence_rtl_test: atChapter(5, "in_progress", { todayXp: 65, streakDays: 7 }),
    story_stress_test: chapterPreset(farCourseEnd, { level: 11, todayXp: 0, streakDays: 0 }),

    // Welcome back (simulated OS backup restore)
    welcome_back_script: scriptPreset(
      { completedCount: 3 },
      { totalXp: 180, todayXp: 0, streakDays: 0, welcomeBackPending: true }
    ),
    welcome_back_chapter: atChapter(3, "in_progress", {
      level: 3,
      todayXp: 55,
      streakDays: 5,
      welcomeBackPending: true,
    }),
    welcome_back_complete: chapterPreset(farCourseEnd, {
      level: 12,
      todayXp: 0,
      streakDays: 0,
      welcomeBackPending: true,
    }),

    // Main course milestones
    mid_phase_1: atChapter(3, "in_progress", { level: 3, todayXp: 55 }),
    chapter_3_exam_ready: atChapter(3, "ready_for_exam", { level: 3, todayXp: 55 }),
    // Same profile as mid_phase_1 plus open word reviews and two "Moeilijke woorden".
    review_due: atChapter(3, "in_progress", {
      level: 3,
      todayXp: 55,
      reviewDue: { dueWordCount: 8, struggleWordCount: 2, listeningPassed: true },
    }),
    // Start offers 3 words missed today; after practising them it offers the 8 reviews (ZAY-105).
    missed_today: atChapter(3, "in_progress", {
      level: 3,
      todayXp: 55,
      reviewDue: { dueWordCount: 8, missedTodayCount: 3, listeningPassed: true },
    }),
    // Large mixed backlog (ADR-024). The first round takes 8 words of the first group (tier first,
    // then fastest forgetting) and the 2 words of the last group (lowest recall chance).
    srs_backlog: chapterPreset(4, {
      chapters: { [parkedOffset + 98]: "passed" },
      srsWordGroups: [
        { count: 12, priorityTier: 1, stability: 3, answeredDaysAgo: 4, pillars: ["vocabulary"] },
        { count: 6, priorityTier: 1, stability: 20, answeredDaysAgo: 25, pillars: ["vocabulary"] },
        { count: 8, priorityTier: 2, stability: 2, answeredDaysAgo: 5, pillars: ["vocabulary"] },
        { count: 4, priorityTier: 2, stability: 10, answeredDaysAgo: 120, pillars: ["vocabulary"] },
        { count: 2, priorityTier: 3, stability: 5, answeredDaysAgo: 200, pillars: ["vocabulary"] },
      ],
    }),
    // One round with every mastery state (ADR-024), in this order: mastered and not due, mastered
    // and due, almost mastered without listening, almost mastered without reading, and expired.
    srs_mastery: chapterPreset(3, {
      srsWordGroups: [
        { count: 4, stability: 28, answeredDaysAgo: 3, pillars: ALL_WORD_PILLARS },
        { count: 2, stability: 28, answeredDaysAgo: 28, pillars: ALL_WORD_PILLARS },
        { count: 2, stability: 28, answeredDaysAgo: 28, pillars: ["vocabulary", "serto_reading"] },
        { count: 2, stability: 28, answeredDaysAgo: 28, pillars: ["vocabulary", "listening"] },
        { count: 2, stability: 28, answeredDaysAgo: 60, pillars: ALL_WORD_PILLARS },
      ],
    }),
    // Practice reminders. These earn XP on the day of seeding, which can reach the daily goal and
    // silence that day, so emulator scenarios seed them a day earlier
    // (`npm run device -- run reminders`).
    reminder_script: scriptPreset(
      { completedCount: 2 },
      { totalXp: 120, todayXp: 35, streakDays: 2, reminder: { preset: "evening" } }
    ),
    reminder_sunday: scriptPreset(
      { completedCount: 2 },
      { totalXp: 120, todayXp: 35, streakDays: 2, reminder: { preset: "sunday" } }
    ),
    reminder_words_due: atChapter(3, "in_progress", {
      level: 3,
      todayXp: 55,
      reviewDue: { dueWordCount: 8, struggleWordCount: 2, listeningPassed: true },
      reminder: { preset: "evening" },
    }),
    // Mastered letters are not due yet: due reviews would come before the exam.
    reminder_exam_next: scriptPreset(
      { completedCount: 6, examState: "not_taken", mastery: "mastered" },
      { reminder: { preset: "evening" } }
    ),
    // First offer answered with "Later" 8 days ago, followed by three active days.
    reminder_second_offer: scriptPreset(
      { completedCount: 2 },
      {
        totalXp: 120,
        todayXp: 35,
        streakDays: 3,
        reminder: { preset: "off", offerCount: 1, lastOfferedDaysAgo: 8 },
      }
    ),
    // Streak screen (ADR-026). The names give the day that one finished round makes of it.
    // `EXPO_PUBLIC_DEV_APPLY_MODE=always` puts the same day back at every app start.
    streak_day_1: streakPreset({ totalXp: 0, streakDays: 0 }),
    streak_day_5: streakPreset({ streakDays: 4 }),
    // Five days earn the rest day that covers yesterday.
    streak_rest_day: streakPreset({ streakDays: 5, streakEndedDaysAgo: 2 }),
    streak_after_break: streakPreset({ streakDays: 4, streakEndedDaysAgo: 5 }),
    streak_milestone: streakPreset({ streakDays: 6 }),
    streak_long: streakPreset({ level: 16, streakDays: 364 }),
    // Skipping ahead (ADR-025): the first Part 2 phase is halfway, so its exam is open early.
    phase_exam_early: atChapter(2, "in_progress", { level: 3, todayXp: 55 }),
    // The same learner after passing that exam: chapters 2 to 4 are skipped, chapter 5 is next.
    phase_skipped: atChapter(2, "in_progress", { level: 3, todayXp: 55, passedPhaseExams: [firstPhaseId] }),
    // Checks of skipped words in ordinary lessons. Chapters 2 to 4 are skipped, and chapter 5 asks
    // first the second proof of a word from yesterday, then a new word of the same chapter. One
    // mistake on that new word recommends the chapter.
    skipped_word_check: chapterPreset(1, {
      level: 3,
      todayXp: 55,
      passedPhaseExams: [firstPhaseId],
      skippedCheck: { waitingCount: 1, wrongCount: 2 },
    }),
    phase_1_done: chapterPreset(phase1End, { todayXp: 65, streakDays: 7 }),
    phase_2_done: chapterPreset(phase2End, { level: 7, todayXp: 70, streakDays: 10 }),
    phase_4_done: chapterPreset(phaseEndOrder(4), { level: 10, todayXp: 70, streakDays: 12 }),
    // Passed 19 chapters and 4 phases of the previous path, right before the real transition.
    renewed_path: previousPathPreset(previousPath),
    two_exams_open: atChapter(5, "ready_for_exam", {
      level: 5,
      chapters: { 6: "ready_for_exam" },
    }),
    exam_half_done: atChapter(3, "ready_for_exam", {
      level: 3,
      unfinishedExam: { chapter: 3, answeredCount: 5 },
    }),
    phase_exam_half_done: chapterPreset(phase1End, {
      level: 5,
      passedPhaseExams: [],
      unfinishedExam: { phase: firstPhaseId, answeredCount: 8 },
    }),
    mid_course: atChapter(15, "ready_for_exam", { level: 9, todayXp: 80, streakDays: 14 }),
    part_2_done: chapterPreset(farCourseEnd, { level: 12, todayXp: 85, streakDays: 18 }),
    almost_done: atChapter(maxActiveChapterOrder, "ready_for_exam", {
      level: 15,
      todayXp: 90,
      streakDays: 25,
      scriptPhase: "mastered",
    }),
    advanced_all: {
      level: 16,
      todayXp: 100,
      streakDays: 30,
      scriptPhase: "mastered",
      chapters: Object.fromEntries(
        Array.from({ length: maxActiveChapterOrder }, (_, idx) => [idx + 1, "mastered"] as const)
      ),
    },
  } satisfies Record<string, DevPresetConfig>;
}

export type DevPresetName = keyof ReturnType<typeof buildDevPresets>;
export const DEV_PRESET_NAMES = Object.keys(buildDevPresets()) as DevPresetName[];
export type DevStartupConfig = DevExperienceConfig<DevPresetName>;

export function isDevPresetName(value: string): value is DevPresetName {
  return (DEV_PRESET_NAMES as string[]).includes(value);
}

export function getDevPreset(name: DevPresetName): DevPresetConfig {
  return buildDevPresets()[name];
}
