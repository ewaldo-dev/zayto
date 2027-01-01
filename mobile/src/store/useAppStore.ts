import { create } from "zustand";
import type { LinkedProgressFile } from "../core/backup/progressBackupModel";
import type { ReminderState } from "../core/db/repositories/ReminderRepository";
import type { SaveOfferState } from "../core/db/repositories/SaveOfferRepository";
import { DAILY_GOAL_XP } from "../core/config/dailyGoalOptions";
import type { ExamLevel } from "../core/config/examLevelOptions";
import { DEFAULT_CRASH_REPORTING_ENABLED } from "../core/config/feedbackDefaults";
import type { LearnerProfile } from "../core/preferences/onboardingPreferencesModel";
import {
  type DailyGoal,
  DEFAULT_USER_PREFERENCES,
  UserPreferences,
} from "../core/preferences/userPreferencesModel";
import type { StreakSummary } from "../engine/streakModel";
import { LevelUpEvent } from "../engine/levels";
import type { StreakMoment } from "../features/streak-moment/model/streakMomentModel";

export type { ScriptDisplayMode } from "../core/preferences/userPreferencesModel";
export type ThemeMode = "light" | "dark";
/** What the OS allows for reminders now; separate from the stored choice. */
export type ReminderDelivery = "allowed" | "askable" | "blocked";

/**
 * Resolves the initial theme mode. Production builds always stay `"light"`; in `__DEV__`,
 * setting `EXPO_PUBLIC_DEV_DARK_MODE` to `true`, `1`, or `yes` starts the app in `"dark"`.
 */
export function resolveInitialThemeMode(
  rawFlag: string | undefined = process.env.EXPO_PUBLIC_DEV_DARK_MODE,
  isDev: boolean = typeof __DEV__ !== "undefined" && __DEV__
): ThemeMode {
  if (!isDev || !rawFlag) return "light";
  const norm = rawFlag.trim().toLowerCase();
  return norm === "1" || norm === "true" || norm === "yes" ? "dark" : "light";
}

export interface SyncedUserStats extends StreakSummary {
  totalXp: number;
  todayXp: number;
}

export interface XpGainEvent {
  id: number;
  pulseSeq: number;
  amount: number;
}

let nextXpGainId = 1;

/** What the last practice session left for the streak screen. */
interface WaitingStreakMoment {
  armed: boolean;
  earned: boolean;
}

export interface OnboardingDraft {
  stepIndex: number;
  profile: LearnerProfile;
  /** Wants to restore a saved file; `undefined` until the learner has chosen a starting point. */
  isReturning?: boolean;
  dailyGoal: DailyGoal;
  examLevel: ExamLevel;
  optedSilentOnMicStep: boolean;
}

interface AppState extends UserPreferences, SyncedUserStats {
  /**
   * Always "light" for learners, so there is no setter. In `__DEV__`, `EXPO_PUBLIC_DEV_DARK_MODE`
   * can start the app in `"dark"`, and contrast tests set it directly. A real learner toggle also
   * has to replace the fixed system button style in `plugins/withTransparentNavigationBar.js`.
   */
  themeMode: ThemeMode;

  /** XP target of the chosen `dailyGoal`. */
  dailyGoalXp: number;

  // Global Level-Up celebration queue & transient XP toast
  pendingLevelUp: LevelUpEvent | null;
  showLevelUpModal: boolean;
  lastLevelUpActiveAtMs: number | null;
  xpGainEvent: XpGainEvent | null;
  /** Transient: passed sessions since app start, so celebrations can take turns. */
  sessionEndSeq: number;
  /** Transient: what the streak pill on Start last showed for today, `null` before that. */
  streakShownActive: boolean | null;
  /** Transient: a practice session ended, so the streak screen may open over its result. */
  streakMoment: WaitingStreakMoment;
  /** Transient: a practice session was left halfway and its screen may still be closing. */
  isLeavingSession: boolean;
  /** Transient: what the open streak screen shows. */
  activeStreakMoment: StreakMoment | null;
  /** Transient: Android rebuilds the screen when the font size changes during onboarding. */
  onboardingDraft: OnboardingDraft | null;

  // In-app feedback & backup state (hydrated from SQLite app_meta + feedback_outbox)
  legalAccepted: boolean;
  cloudBackupEnabled: boolean;
  cloudBackupLastSyncedAtMs: number | null;
  cloudBackupNoticeSeen: boolean;
  cloudBackupWriteFailed: boolean;
  lastManualExportAtMs: number | null;
  linkedProgressFile: LinkedProgressFile | null;
  /** Transient: a session was completed or progress restored since the last save offer. */
  saveOfferArmed: boolean;
  saveOffer: SaveOfferState;
  /** Transient: when a save offer last made way for another one or for a later day. */
  saveOfferPostponedAtMs: number | null;
  reminder: ReminderState;
  /** Transient: a session was passed since the last chance to offer reminders. */
  reminderOfferArmed: boolean;
  /** Transient: a session was passed since the last chance to offer the pass mark. */
  examLevelOfferArmed: boolean;
  /** Transient: `null` until the OS was asked for the first time after app start. */
  reminderDelivery: ReminderDelivery | null;
  feedbackShakeEnabled: boolean;
  crashReportingEnabled: boolean;
  pendingFeedbackCount: number;
  failedFeedbackCount: number;
  feedbackModalRequestSeq: number;
  feedbackModalOpen: boolean;
  feedbackSubmittedThisSession: boolean;

  // Actions
  applyUserPreferences: (preferences: Partial<UserPreferences>) => void;
  setLegalAccepted: (accepted: boolean) => void;
  setCloudBackupEnabled: (enabled: boolean) => void;
  setCloudBackupLastSyncedAtMs: (timestampMs: number | null) => void;
  setCloudBackupNoticeSeen: (seen: boolean) => void;
  setCloudBackupWriteFailed: (failed: boolean) => void;
  setLastManualExportAtMs: (timestampMs: number | null) => void;
  setLinkedProgressFile: (link: LinkedProgressFile | null) => void;
  setSaveOfferArmed: (armed: boolean) => void;
  setSaveOffer: (state: SaveOfferState) => void;
  setReminder: (state: ReminderState) => void;
  setSaveOfferPostponedAtMs: (timestampMs: number | null) => void;
  setReminderOfferArmed: (armed: boolean) => void;
  setReminderDelivery: (delivery: ReminderDelivery) => void;
  setExamLevelOfferArmed: (armed: boolean) => void;
  /** Arms or drops both offers that may follow any session, and drops a waiting exam level. */
  setPostSessionOffersArmed: (armed: boolean) => void;
  setFeedbackShakeEnabled: (enabled: boolean) => void;
  setCrashReportingEnabled: (enabled: boolean) => void;
  setPendingFeedbackCount: (count: number) => void;
  setFailedFeedbackCount: (count: number) => void;
  requestOpenFeedbackModal: () => void;
  setFeedbackModalOpen: (open: boolean) => void;
  markFeedbackSubmittedThisSession: () => void;
  hydrateStatsFromDb: (stats: SyncedUserStats) => void;
  queueLevelUp: (event: LevelUpEvent, showImmediately?: boolean) => void;
  triggerPendingLevelUp: () => void;
  dismissLevelUp: () => void;
  /** Counts a passed session. Its summary shows the XP, so the XP toast goes. */
  markSessionPassed: () => void;
  setStreakShownActive: (active: boolean) => void;
  setStreakMoment: (moment: WaitingStreakMoment) => void;
  setIsLeavingSession: (isLeaving: boolean) => void;
  setActiveStreakMoment: (moment: StreakMoment | null) => void;
  setOnboardingDraft: (draft: OnboardingDraft | null) => void;
  emitXpGain: (amount: number) => void;
  clearXpGain: (id: number, pulseSeq: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  ...DEFAULT_USER_PREFERENCES,
  themeMode: resolveInitialThemeMode(),

  totalXp: 0,
  todayXp: 0,
  dailyGoalXp: DAILY_GOAL_XP[DEFAULT_USER_PREFERENCES.dailyGoal],
  currentStreak: 0,
  longestStreak: 0,
  restDays: 0,
  practicedToday: false,
  restDayEarnedToday: false,
  coveredDates: [],
  lastActiveDateIso: null,

  pendingLevelUp: null,
  showLevelUpModal: false,
  lastLevelUpActiveAtMs: null,
  xpGainEvent: null,
  sessionEndSeq: 0,
  streakShownActive: null,
  streakMoment: { armed: false, earned: false },
  isLeavingSession: false,
  activeStreakMoment: null,
  onboardingDraft: null,

  legalAccepted: false,
  cloudBackupEnabled: true,
  cloudBackupLastSyncedAtMs: null,
  cloudBackupNoticeSeen: false,
  cloudBackupWriteFailed: false,
  lastManualExportAtMs: null,
  linkedProgressFile: null,
  saveOfferArmed: false,
  saveOffer: { shownCount: 0, lastShownAtMs: null },
  reminder: { preset: "off", offerCount: 0, lastOfferedAtMs: null, isOfferClosed: false },
  saveOfferPostponedAtMs: null,
  reminderOfferArmed: false,
  examLevelOfferArmed: false,
  reminderDelivery: null,
  feedbackShakeEnabled: true,
  crashReportingEnabled: DEFAULT_CRASH_REPORTING_ENABLED,
  pendingFeedbackCount: 0,
  failedFeedbackCount: 0,
  feedbackModalRequestSeq: 0,
  feedbackModalOpen: false,
  feedbackSubmittedThisSession: false,

  applyUserPreferences: (preferences) =>
    set({
      ...preferences,
      ...(preferences.dailyGoal ? { dailyGoalXp: DAILY_GOAL_XP[preferences.dailyGoal] } : {}),
    }),
  setLegalAccepted: (accepted) => set({ legalAccepted: accepted }),
  setCloudBackupEnabled: (enabled) => set({ cloudBackupEnabled: enabled }),
  setCloudBackupLastSyncedAtMs: (timestampMs) => set({ cloudBackupLastSyncedAtMs: timestampMs }),
  setCloudBackupNoticeSeen: (seen) => set({ cloudBackupNoticeSeen: seen }),
  setCloudBackupWriteFailed: (failed) => set({ cloudBackupWriteFailed: failed }),
  setLastManualExportAtMs: (timestampMs) => set({ lastManualExportAtMs: timestampMs }),
  setLinkedProgressFile: (link) => set({ linkedProgressFile: link }),
  setSaveOfferArmed: (armed) => set({ saveOfferArmed: armed }),
  setSaveOffer: (state) => set({ saveOffer: state }),
  setSaveOfferPostponedAtMs: (timestampMs) => set({ saveOfferPostponedAtMs: timestampMs }),
  setReminder: (state) => set({ reminder: state }),
  setReminderOfferArmed: (armed) => set({ reminderOfferArmed: armed }),
  setReminderDelivery: (delivery) => set({ reminderDelivery: delivery }),
  setExamLevelOfferArmed: (armed) => set({ examLevelOfferArmed: armed }),
  setPostSessionOffersArmed: (armed) =>
    set({ saveOfferArmed: armed, reminderOfferArmed: armed, examLevelOfferArmed: armed }),
  setFeedbackShakeEnabled: (enabled) => set({ feedbackShakeEnabled: enabled }),
  setCrashReportingEnabled: (enabled) => set({ crashReportingEnabled: enabled }),
  setPendingFeedbackCount: (count) => set({ pendingFeedbackCount: count }),
  setFailedFeedbackCount: (count) => set({ failedFeedbackCount: count }),
  requestOpenFeedbackModal: () =>
    set((state) => ({ feedbackModalRequestSeq: state.feedbackModalRequestSeq + 1 })),
  setFeedbackModalOpen: (open) =>
    set((state) => (state.feedbackModalOpen === open ? state : { feedbackModalOpen: open })),
  markFeedbackSubmittedThisSession: () => set({ feedbackSubmittedThisSession: true }),

  hydrateStatsFromDb: (stats) => set(stats),

  queueLevelUp: (event, showImmediately = false) =>
    set((state) => {
      const merged: LevelUpEvent = state.pendingLevelUp
        ? {
            fromLevel: state.pendingLevelUp.fromLevel,
            toLevel: Math.max(state.pendingLevelUp.toLevel, event.toLevel),
            tier: event.tier,
            totalXp: event.totalXp,
          }
        : event;
      const nextShowModal = showImmediately ? true : state.showLevelUpModal;
      return {
        pendingLevelUp: merged,
        showLevelUpModal: nextShowModal,
        lastLevelUpActiveAtMs: nextShowModal ? Date.now() : state.lastLevelUpActiveAtMs,
        xpGainEvent: nextShowModal ? null : state.xpGainEvent,
      };
    }),

  triggerPendingLevelUp: () =>
    set((state) =>
      state.pendingLevelUp
        ? { showLevelUpModal: true, lastLevelUpActiveAtMs: Date.now(), xpGainEvent: null }
        : state
    ),

  dismissLevelUp: () =>
    set({
      pendingLevelUp: null,
      showLevelUpModal: false,
      lastLevelUpActiveAtMs: Date.now(),
    }),

  markSessionPassed: () =>
    set((state) => ({ sessionEndSeq: state.sessionEndSeq + 1, xpGainEvent: null })),

  setStreakShownActive: (active) => set({ streakShownActive: active }),
  setStreakMoment: (moment) => set({ streakMoment: moment }),
  setIsLeavingSession: (isLeaving) => set({ isLeavingSession: isLeaving }),
  setActiveStreakMoment: (moment) => set({ activeStreakMoment: moment }),
  setOnboardingDraft: (draft) => set({ onboardingDraft: draft }),

  emitXpGain: (amount) =>
    set((state) => {
      const safeAmount = Math.floor(amount);
      if (!Number.isFinite(safeAmount) || safeAmount <= 0 || state.showLevelUpModal) {
        return state;
      }
      if (state.xpGainEvent) {
        return {
          xpGainEvent: {
            id: state.xpGainEvent.id,
            pulseSeq: state.xpGainEvent.pulseSeq + 1,
            amount: state.xpGainEvent.amount + safeAmount,
          },
        };
      }
      return {
        xpGainEvent: {
          id: nextXpGainId++,
          pulseSeq: 1,
          amount: safeAmount,
        },
      };
    }),

  clearXpGain: (id, pulseSeq) =>
    set((state) => {
      if (
        state.xpGainEvent &&
        state.xpGainEvent.id === id &&
        state.xpGainEvent.pulseSeq === pulseSeq
      ) {
        return { xpGainEvent: null };
      }
      return state;
    }),
}));
