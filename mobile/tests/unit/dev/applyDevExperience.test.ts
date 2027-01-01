import * as progressBackupStorage from "../../../src/core/backup/progressBackupStorage";
import { applyDevExperienceOnStartup } from "../../../src/dev/applyDevExperience";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import {
  finishStreakMoment,
  leaveThroughStreakMoment,
} from "../../../src/features/streak-moment/engine/streakMomentEngine";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/dev/devStartupConfig", () => ({
  DEV_STARTUP_CONFIG: { enabled: true, preset: "fresh", applyMode: "always" },
}));
jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  hydrateUserPreferencesFromDb: jest.fn(),
}));

const mockApplyProfile = () =>
  jest.spyOn(DevSeedRepository.prototype, "applyProfile").mockReturnValue({
    totalXp: 0,
    reviewDue: { dueWordCount: 0, struggleWordCount: 0 },
  } as ReturnType<DevSeedRepository["applyProfile"]>);

describe("applyDevExperienceOnStartup", () => {
  afterEach(() => jest.restoreAllMocks());

  test("forgets a waiting or open streak screen of the progress before the preset", () => {
    jest.spyOn(console, "info").mockImplementation(() => {});
    mockApplyProfile();
    const store = useAppStore.getState();
    store.setStreakMoment({ armed: true, earned: true });
    store.setActiveStreakMoment({
      kind: "first",
      currentStreak: 1,
      restDays: 0,
      coveredDates: [],
      lastActiveDateIso: "2027-01-20",
      todayIso: "2027-01-20",
      isEarned: true,
    });

    applyDevExperienceOnStartup();

    expect(useAppStore.getState().activeStreakMoment).toBeNull();
    expect(useAppStore.getState().streakMoment).toEqual({ armed: false, earned: false });
    const nextAction = jest.fn();
    leaveThroughStreakMoment(nextAction);
    finishStreakMoment();
    expect(nextAction).toHaveBeenCalledTimes(1);
  });

  test("deletes the stale backup snapshot before it applies a preset", () => {
    jest.spyOn(console, "info").mockImplementation(() => {});
    const deleteSpy = jest
      .spyOn(progressBackupStorage, "deleteBackupSnapshotFile")
      .mockReturnValue(true);
    const applySpy = mockApplyProfile();

    applyDevExperienceOnStartup();

    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(applySpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy.mock.invocationCallOrder[0]).toBeLessThan(
      applySpy.mock.invocationCallOrder[0]
    );
  });
});
