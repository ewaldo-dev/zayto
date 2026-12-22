import { create } from "zustand";
import { DEFAULT_CRASH_REPORTING_ENABLED } from "../core/config/feedbackDefaults";
import type { ScriptSpeakingMode } from "../core/db/repositories";
import { LevelUpEvent } from "../engine/levels";

export type ScriptDisplayMode = "dual" | "serto_only" | "latin_only";
export type ThemeMode = "light" | "dark";

export interface SyncedUserStats {
  totalXp: number;
  todayXp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDateIso: string | null;
}

interface AppState {
  scriptMode: ScriptDisplayMode;
  themeMode: ThemeMode;
  reviewSilentMode: boolean;
  writingMutedForSession: boolean;
  scriptAutoPlayAudio: boolean;
  scriptSpeakingEnabled: boolean;
  scriptSpeakingMode: ScriptSpeakingMode;

  // Persistent stats (always synchronized from SQLite daily_activity)
  totalXp: number;
  todayXp: number;
  dailyGoalXp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDateIso: string | null;

  // Global Level-Up celebration queue
  pendingLevelUp: LevelUpEvent | null;
  showLevelUpModal: boolean;

  // In-app feedback state (hydrated from SQLite app_meta + feedback_outbox)
  legalAccepted: boolean;
  feedbackShakeEnabled: boolean;
  crashReportingEnabled: boolean;
  pendingFeedbackCount: number;
  failedFeedbackCount: number;
  feedbackModalRequestSeq: number;

  // Actions
  setReviewSilentMode: (silent: boolean) => void;
  setWritingMutedForSession: (muted: boolean) => void;
  setScriptAutoPlayAudio: (enabled: boolean) => void;
  setScriptSpeakingEnabled: (enabled: boolean) => void;
  setScriptSpeakingMode: (mode: ScriptSpeakingMode) => void;
  setLegalAccepted: (accepted: boolean) => void;
  setFeedbackShakeEnabled: (enabled: boolean) => void;
  setCrashReportingEnabled: (enabled: boolean) => void;
  setPendingFeedbackCount: (count: number) => void;
  setFailedFeedbackCount: (count: number) => void;
  requestOpenFeedbackModal: () => void;
  hydrateStatsFromDb: (stats: SyncedUserStats) => void;
  queueLevelUp: (event: LevelUpEvent, showImmediately?: boolean) => void;
  triggerPendingLevelUp: () => void;
  dismissLevelUp: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  scriptMode: "dual",
  themeMode: "light",
  reviewSilentMode: false,
  writingMutedForSession: false,
  scriptAutoPlayAudio: false,
  scriptSpeakingEnabled: true,
  scriptSpeakingMode: "all",

  totalXp: 0,
  todayXp: 0,
  dailyGoalXp: 100,
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDateIso: null,

  pendingLevelUp: null,
  showLevelUpModal: false,

  legalAccepted: false,
  feedbackShakeEnabled: true,
  crashReportingEnabled: DEFAULT_CRASH_REPORTING_ENABLED,
  pendingFeedbackCount: 0,
  failedFeedbackCount: 0,
  feedbackModalRequestSeq: 0,

  setReviewSilentMode: (silent) => set({ reviewSilentMode: silent }),
  setWritingMutedForSession: (muted) => set({ writingMutedForSession: muted }),
  setScriptAutoPlayAudio: (enabled) => set({ scriptAutoPlayAudio: enabled }),
  setLegalAccepted: (accepted) => set({ legalAccepted: accepted }),
  setFeedbackShakeEnabled: (enabled) => set({ feedbackShakeEnabled: enabled }),
  setCrashReportingEnabled: (enabled) => set({ crashReportingEnabled: enabled }),
  setPendingFeedbackCount: (count) => set({ pendingFeedbackCount: count }),
  setFailedFeedbackCount: (count) => set({ failedFeedbackCount: count }),
  requestOpenFeedbackModal: () =>
    set((state) => ({ feedbackModalRequestSeq: state.feedbackModalRequestSeq + 1 })),
  setScriptSpeakingEnabled: (enabled) =>
    set((state) => ({
      scriptSpeakingEnabled: enabled,
      scriptSpeakingMode: enabled
        ? state.scriptSpeakingMode === "focus"
          ? "focus"
          : "all"
        : "silent",
    })),
  setScriptSpeakingMode: (mode) =>
    set({
      scriptSpeakingMode: mode,
      scriptSpeakingEnabled: mode !== "silent",
    }),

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
      return {
        pendingLevelUp: merged,
        showLevelUpModal: showImmediately ? true : state.showLevelUpModal,
      };
    }),

  triggerPendingLevelUp: () =>
    set((state) => (state.pendingLevelUp ? { showLevelUpModal: true } : state)),

  dismissLevelUp: () =>
    set({
      pendingLevelUp: null,
      showLevelUpModal: false,
    }),
}));
