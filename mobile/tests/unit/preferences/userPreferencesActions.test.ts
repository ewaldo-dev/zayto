import * as Haptics from "expo-haptics";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import {
  completeOnboardingWithPreferences,
  hydrateUserPreferencesFromDb,
  updateUserPreferences,
} from "../../../src/core/preferences/userPreferencesActions";
import { DEFAULT_USER_PREFERENCES } from "../../../src/core/preferences/userPreferencesModel";
import { useAppStore } from "../../../src/store/useAppStore";

const mockResolveInitial = jest.fn();
const mockSave = jest.fn();
const mockCompleteOnboarding = jest.fn();
const mockMarkBackupNoticeSeenAndDirty = jest.fn();
const mockMarkProgressBackupDirty = jest.fn();
const mockSetCloudBackupEnabled = jest.fn();
const mockSyncProgressBackupSnapshot = jest.fn();

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markBackupNoticeSeenAndDirty: (...args: unknown[]) => mockMarkBackupNoticeSeenAndDirty(...args),
  markProgressBackupDirty: (...args: unknown[]) => mockMarkProgressBackupDirty(...args),
  setCloudBackupEnabled: (...args: unknown[]) => mockSetCloudBackupEnabled(...args),
  syncProgressBackupSnapshot: (...args: unknown[]) => mockSyncProgressBackupSnapshot(...args),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  userPreferencesRepository: {
    resolveInitialUserPreferences: (...args: unknown[]) => mockResolveInitial(...args),
    saveUserPreferences: (...args: unknown[]) => mockSave(...args),
    completeOnboarding: (...args: unknown[]) => mockCompleteOnboarding(...args),
  },
}));

describe("userPreferencesActions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetCloudBackupEnabled.mockImplementation((enabled: boolean) => ({
      enabled,
      lastSyncedAtMs: enabled ? 123456 : null,
    }));
    mockSyncProgressBackupSnapshot.mockReturnValue(123456);
    useAppStore.getState().applyUserPreferences(DEFAULT_USER_PREFERENCES);
  });

  test("hydrate eagerly migrates legacy values once and hydrates the store", () => {
    const migrated = {
      ...DEFAULT_USER_PREFERENCES,
      scriptSpeakingMode: "focus" as const,
      scriptAutoPlayAudio: true,
    };
    mockResolveInitial.mockReturnValue({
      preferences: migrated,
      shouldPersistMigrated: true,
    });
    mockSave.mockReturnValue(migrated);

    hydrateUserPreferencesFromDb();

    expect(mockSave).toHaveBeenCalledWith(migrated);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("focus");
    expect(useAppStore.getState().scriptAutoPlayAudio).toBe(true);
  });

  test("hydrate does not write when preferences are already current and falls back to defaults on read error", () => {
    mockResolveInitial.mockReturnValue({
      preferences: { ...DEFAULT_USER_PREFERENCES, reviewSilentMode: true },
      shouldPersistMigrated: false,
    });
    hydrateUserPreferencesFromDb();
    expect(mockSave).not.toHaveBeenCalled();
    expect(useAppStore.getState().reviewSilentMode).toBe(true);

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockResolveInitial.mockImplementationOnce(() => {
      throw new Error("disk error");
    });
    hydrateUserPreferencesFromDb();
    expect(useAppStore.getState().reviewSilentMode).toBe(false);
    warnSpy.mockRestore();
  });

  test("update writes synchronously before the single store update and does not touch the store on failure", () => {
    const order: string[] = [];
    mockSave.mockImplementation((next) => {
      order.push("db");
      return next;
    });
    const unsubscribe = useAppStore.subscribe(() => {
      order.push("store");
    });

    const updated = updateUserPreferences({ reviewSilentMode: true });
    unsubscribe();

    expect(updated).toBe(true);
    expect(order).toEqual(["db", "store"]);
    expect(useAppStore.getState().reviewSilentMode).toBe(true);

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSave.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    const before = useAppStore.getState();
    expect(updateUserPreferences({ scriptMode: "latin_only" })).toBe(false);
    expect(useAppStore.getState().scriptMode).toBe(before.scriptMode);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  test("the chosen goal sets the XP target, and a failed save leaves both alone", () => {
    mockSave.mockImplementation((next) => next);
    expect(useAppStore.getState().dailyGoalXp).toBe(30);
    expect(updateUserPreferences({ dailyGoal: "regular" })).toBe(true);
    expect(useAppStore.getState()).toMatchObject({ dailyGoal: "regular", dailyGoalXp: 60 });

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSave.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    expect(updateUserPreferences({ dailyGoal: "intensive" })).toBe(false);
    expect(useAppStore.getState()).toMatchObject({ dailyGoal: "regular", dailyGoalXp: 60 });
    warnSpy.mockRestore();
  });

  test("the exam level is saved, and a failed save keeps the old one", () => {
    mockSave.mockImplementation((next) => next);
    expect(updateUserPreferences({ examLevel: "strict" })).toBe(true);
    expect(mockSave).toHaveBeenLastCalledWith(expect.objectContaining({ examLevel: "strict" }));
    expect(useAppStore.getState().examLevel).toBe("strict");

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSave.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    expect(updateUserPreferences({ examLevel: "lenient" })).toBe(false);
    expect(useAppStore.getState().examLevel).toBe("strict");
    warnSpy.mockRestore();
  });

  test("the haptics choice works from startup and after every change", () => {
    mockSave.mockImplementation((next) => next);
    mockResolveInitial.mockReturnValue({
      preferences: { ...DEFAULT_USER_PREFERENCES, haptics: false },
      shouldPersistMigrated: false,
    });
    hydrateUserPreferencesFromDb();
    triggerSelectionHaptic();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();

    updateUserPreferences({ haptics: true });
    triggerSelectionHaptic();
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  test("completeOnboarding updates the store only after the transaction succeeds", () => {
    const preferences = {
      ...DEFAULT_USER_PREFERENCES,
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus" as const,
    };
    mockCompleteOnboarding.mockReturnValue({
      onboarding: {
        completed: true,
        learnerProfile: "heritage",
        legalAcceptedAt: null,
        legalVersion: null,
      },
      preferences,
    });

    expect(
      completeOnboardingWithPreferences({
        learnerProfile: "heritage",
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "focus",
        dailyGoal: "calm",
        examLevel: "normal",
      })
    ).toBe(true);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("focus");

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockCompleteOnboarding.mockImplementationOnce(() => {
      throw new Error("transaction failed");
    });
    expect(
      completeOnboardingWithPreferences({
        learnerProfile: "heritage",
        scriptAutoPlayAudio: false,
        scriptSpeakingMode: "all",
        dailyGoal: "calm",
        examLevel: "normal",
      })
    ).toBe(false);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("focus");
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  test("completeOnboarding leaves the copy choice and notice alone and only marks the copy outdated", () => {
    mockCompleteOnboarding.mockReturnValue({
      onboarding: {
        completed: true,
        learnerProfile: "beginner",
        legalAcceptedAt: null,
        legalVersion: null,
      },
      preferences: { ...DEFAULT_USER_PREFERENCES, scriptAutoPlayAudio: true },
    });

    expect(
      completeOnboardingWithPreferences({
        learnerProfile: "beginner",
        scriptAutoPlayAudio: true,
        scriptSpeakingMode: "all",
        dailyGoal: "calm",
        examLevel: "normal",
      })
    ).toBe(true);
    expect(mockMarkBackupNoticeSeenAndDirty).not.toHaveBeenCalled();
    expect(mockSetCloudBackupEnabled).not.toHaveBeenCalled();
    expect(mockMarkProgressBackupDirty).toHaveBeenCalledTimes(1);
    expect(mockSyncProgressBackupSnapshot).not.toHaveBeenCalled();
  });
});
