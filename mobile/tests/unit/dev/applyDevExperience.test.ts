import * as progressBackupStorage from "../../../src/core/backup/progressBackupStorage";
import { applyDevExperienceOnStartup } from "../../../src/dev/applyDevExperience";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";

jest.mock("../../../src/dev/devStartupConfig", () => ({
  DEV_STARTUP_CONFIG: { enabled: true, preset: "fresh", applyMode: "always" },
}));
jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  hydrateUserPreferencesFromDb: jest.fn(),
}));

describe("applyDevExperienceOnStartup", () => {
  afterEach(() => jest.restoreAllMocks());

  test("deletes the stale backup snapshot before it applies a preset", () => {
    jest.spyOn(console, "info").mockImplementation(() => {});
    const deleteSpy = jest
      .spyOn(progressBackupStorage, "deleteBackupSnapshotFile")
      .mockReturnValue(true);
    const applySpy = jest.spyOn(DevSeedRepository.prototype, "applyProfile").mockReturnValue({
      totalXp: 0,
      reviewDue: { dueWordCount: 0, struggleWordCount: 0 },
    } as ReturnType<DevSeedRepository["applyProfile"]>);

    applyDevExperienceOnStartup();

    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(applySpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy.mock.invocationCallOrder[0]).toBeLessThan(
      applySpy.mock.invocationCallOrder[0]
    );
  });
});
