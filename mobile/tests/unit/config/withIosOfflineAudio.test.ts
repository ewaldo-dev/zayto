import fs from "fs";
import path from "path";

type ModCallback = (modConfig: {
  modRequest: { projectRoot: string; projectName: string };
  modResults: MockXcodeProject;
}) => unknown;

interface MockXcodeProject {
  hasFile: jest.Mock<boolean, [string]>;
  getFirstTarget: jest.Mock<{ uuid: string } | undefined, []>;
  getFirstProject: jest.Mock<{ firstProject: { mainGroup: string } } | undefined, []>;
  findPBXGroupKey: jest.Mock<string | undefined, [{ name: string }]>;
  addResourceFile: jest.Mock<void, [string, { lastKnownFileType: string; target: string }, string]>;
}

let capturedCallback: ModCallback | null = null;

jest.mock("expo/config-plugins", () => ({
  withXcodeProject: (config: unknown, callback: ModCallback) => {
    capturedCallback = callback;
    return config;
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const withIosOfflineAudio = require("../../../plugins/withIosOfflineAudio") as (
  config: Record<string, unknown>
) => Record<string, unknown>;

function createMockXcodeProject(overrides?: Partial<MockXcodeProject>): MockXcodeProject {
  return {
    hasFile: jest.fn<boolean, [string]>(() => false),
    getFirstTarget: jest.fn<{ uuid: string } | undefined, []>(() => ({ uuid: "TARGET_UUID" })),
    getFirstProject: jest.fn<{ firstProject: { mainGroup: string } } | undefined, []>(() => ({
      firstProject: { mainGroup: "MAIN_GROUP_UUID" },
    })),
    findPBXGroupKey: jest.fn<string | undefined, [{ name: string }]>(() => "APP_GROUP_UUID"),
    addResourceFile: jest.fn<
      void,
      [string, { lastKnownFileType: string; target: string }, string]
    >(),
    ...overrides,
  };
}

describe("withIosOfflineAudio", () => {
  const existsSyncSpy = jest.spyOn(fs, "existsSync");

  beforeEach(() => {
    capturedCallback = null;
    existsSyncSpy.mockReset();
  });

  afterAll(() => {
    existsSyncSpy.mockRestore();
  });

  it("no-ops when ios/audio does not exist", () => {
    existsSyncSpy.mockReturnValue(false);
    const modResults = createMockXcodeProject();

    withIosOfflineAudio({});
    capturedCallback?.({
      modRequest: { projectRoot: "/repo/mobile", projectName: "Zayto" },
      modResults,
    });

    expect(existsSyncSpy).toHaveBeenCalledWith(path.join("/repo/mobile", "ios", "audio"));
    expect(modResults.addResourceFile).not.toHaveBeenCalled();
  });

  it("no-ops when the audio folder reference already exists", () => {
    existsSyncSpy.mockReturnValue(true);
    const modResults = createMockXcodeProject({
      hasFile: jest.fn<boolean, [string]>(() => true),
    });

    withIosOfflineAudio({});
    capturedCallback?.({
      modRequest: { projectRoot: "/repo/mobile", projectName: "Zayto" },
      modResults,
    });

    expect(modResults.addResourceFile).not.toHaveBeenCalled();
  });

  it("adds ios/audio folder reference to the project mainGroup instead of the app group", () => {
    existsSyncSpy.mockReturnValue(true);
    const modResults = createMockXcodeProject();

    withIosOfflineAudio({});
    capturedCallback?.({
      modRequest: { projectRoot: "/repo/mobile", projectName: "Zayto" },
      modResults,
    });

    expect(modResults.findPBXGroupKey).not.toHaveBeenCalled();
    expect(modResults.addResourceFile).toHaveBeenCalledWith(
      "audio",
      { lastKnownFileType: "folder", target: "TARGET_UUID" },
      "MAIN_GROUP_UUID"
    );
  });
});
