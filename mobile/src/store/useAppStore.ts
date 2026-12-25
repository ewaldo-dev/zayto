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

export interface XpGainEvent {
  id: number;
  pulseSeq: number;
  amount: number;
}

let nextXpGainId = 1;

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

  // Global Level-Up celebration queue & transient XP toast
  pendingLevelUp: LevelUpEvent | null;
  showLevelUpModal: boolean;
  xpGainEvent: XpGainEvent | null;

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
  emitXpGain: (amount: number) => void;
  clearXpGain: (id: number, pulseSeq: number) => void;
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
  xpGainEvent: null,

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
      const nextShowModal = showImmediately ? true : state.showLevelUpModal;
      return {
        pendingLevelUp: merged,
        showLevelUpModal: nextShowModal,
        xpGainEvent: nextShowModal ? null : state.xpGainEvent,
      };
    }),

  triggerPendingLevelUp: () =>
    set((state) => (state.pendingLevelUp ? { showLevelUpModal: true, xpGainEvent: null } : state)),

  dismissLevelUp: () =>
    set({
      pendingLevelUp: null,
      showLevelUpModal: false,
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
