import { create } from "zustand";
import type { LinkedProgressFile } from "../core/backup/progressBackupModel";
import type { ReminderState } from "../core/db/repositories/ReminderRepository";
import type { SaveOfferState } from "../core/db/repositories/SaveOfferRepository";
import { DEFAULT_CRASH_REPORTING_ENABLED } from "../core/config/feedbackDefaults";
import {
  DEFAULT_USER_PREFERENCES,
  UserPreferences,
} from "../core/preferences/userPreferencesModel";
import { LevelUpEvent } from "../engine/levels";

export type { ScriptDisplayMode } from "../core/preferences/userPreferencesModel";
export type ThemeMode = "light" | "dark";
/** What the OS allows for reminders now; separate from the stored choice. */
export type ReminderDelivery = "allowed" | "askable" | "blocked";

export interface SyncedUserStats {
  totalXp: number;
  todayXp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDateIso: string | null;
}

export interface XpGainEvent {
  id: number;
  pulseSeq: number;
  amount: number;
}

let nextXpGainId = 1;

interface AppState extends UserPreferences {
  /**
   * Always "light" for learners, so there is no setter. It is the switch for a future dark mode, and
   * the contrast tests use it to render the dark theme. A real toggle also has to replace the fixed
   * system button style in `plugins/withTransparentNavigationBar.js`.
   */
  themeMode: ThemeMode;

  // Persistent stats (always synchronized from SQLite daily_activity)
  totalXp: number;
  todayXp: number;
  dailyGoalXp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDateIso: string | null;

  // Global Level-Up celebration queue & transient XP toast
  pendingLevelUp: LevelUpEvent | null;
  showLevelUpModal: boolean;
  lastLevelUpActiveAtMs: number | null;
  xpGainEvent: XpGainEvent | null;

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
  reminder: ReminderState;
  /** Transient: a session was passed since the last chance to offer reminders. */
  reminderOfferArmed: boolean;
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
  setReminderOfferArmed: (armed: boolean) => void;
  setReminderDelivery: (delivery: ReminderDelivery) => void;
  /** Arms or drops both offers that may follow a session. */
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
  emitXpGain: (amount: number) => void;
  clearXpGain: (id: number, pulseSeq: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  ...DEFAULT_USER_PREFERENCES,
  themeMode: "light",

  totalXp: 0,
  todayXp: 0,
  dailyGoalXp: 100,
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDateIso: null,

  pendingLevelUp: null,
  showLevelUpModal: false,
  lastLevelUpActiveAtMs: null,
  xpGainEvent: null,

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
  reminderOfferArmed: false,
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
      ...(preferences.scriptMode !== undefined ? { scriptMode: preferences.scriptMode } : {}),
      ...(preferences.reviewSilentMode !== undefined
        ? { reviewSilentMode: preferences.reviewSilentMode }
        : {}),
      ...(preferences.scriptAutoPlayAudio !== undefined
        ? { scriptAutoPlayAudio: preferences.scriptAutoPlayAudio }
        : {}),
      ...(preferences.scriptSpeakingMode !== undefined
        ? { scriptSpeakingMode: preferences.scriptSpeakingMode }
        : {}),
      ...(preferences.dictionarySortMode !== undefined
        ? { dictionarySortMode: preferences.dictionarySortMode }
        : {}),
      ...(preferences.dictionaryFilter !== undefined
        ? { dictionaryFilter: preferences.dictionaryFilter }
        : {}),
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
  setReminder: (state) => set({ reminder: state }),
  setReminderOfferArmed: (armed) => set({ reminderOfferArmed: armed }),
  setReminderDelivery: (delivery) => set({ reminderDelivery: delivery }),
  setPostSessionOffersArmed: (armed) => set({ saveOfferArmed: armed, reminderOfferArmed: armed }),
  setFeedbackShakeEnabled: (enabled) => set({ feedbackShakeEnabled: enabled }),
  setCrashReportingEnabled: (enabled) => set({ crashReportingEnabled: enabled }),
  setPendingFeedbackCount: (count) => set({ pendingFeedbackCount: count }),
  setFailedFeedbackCount: (count) => set({ failedFeedbackCount: count }),
  requestOpenFeedbackModal: () =>
    set((state) => ({ feedbackModalRequestSeq: state.feedbackModalRequestSeq + 1 })),
  setFeedbackModalOpen: (open) =>
    set((state) => (state.feedbackModalOpen === open ? state : { feedbackModalOpen: open })),
  markFeedbackSubmittedThisSession: () => set({ feedbackSubmittedThisSession: true }),

  hydrateStatsFromDb: (stats) =>
    set({
      totalXp: stats.totalXp,
      todayXp: stats.todayXp,
      currentStreak: stats.currentStreak,
      longestStreak: stats.longestStreak,
      lastActiveDateIso: stats.lastActiveDateIso,
    }),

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
