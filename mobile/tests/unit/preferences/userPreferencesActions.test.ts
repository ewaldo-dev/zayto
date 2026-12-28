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
      })
    ).toBe(false);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("focus");
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});
