import { requireOptionalNativeModule } from "expo";
import { AppState, AppStateStatus } from "react-native";
import {
  resetLocalTimeZoneCache,
  startLocalTimeZoneSync,
} from "../../../src/core/utils/localTimeZone";

jest.mock("expo", () => ({ requireOptionalNativeModule: jest.fn() }));

const resetCache = jest.fn(() => true);
const mockRequire = jest.mocked(requireOptionalNativeModule);

describe("local time zone", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequire.mockReturnValue({ resetCache });
  });
  afterEach(() => jest.restoreAllMocks());

  test("asks the native module to read the time zone again", () => {
    resetLocalTimeZoneCache();
    expect(mockRequire).toHaveBeenCalledWith("ZaytoTimeZone");
    expect(resetCache).toHaveBeenCalledTimes(1);
  });

  test("does nothing in builds without the module", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockRequire.mockReturnValue(null);
    expect(resetLocalTimeZoneCache).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });

  test("warns when the engine could not be reached", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    resetLocalTimeZoneCache();
    expect(warn).not.toHaveBeenCalled();
    resetCache.mockReturnValueOnce(false);
    resetLocalTimeZoneCache();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("never lets a native error reach the caller", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    resetCache.mockImplementationOnce(() => {
      throw new Error("native");
    });
    expect(resetLocalTimeZoneCache).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("refreshes when the app opens or closes until it is stopped", () => {
    const remove = jest.fn();
    let notify: (state: AppStateStatus) => void = () => undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      notify = handler as typeof notify;
      return { remove };
    });
    const stop = startLocalTimeZoneSync();
    notify("inactive");
    expect(resetCache).not.toHaveBeenCalled();
    notify("active");
    notify("background");
    expect(resetCache).toHaveBeenCalledTimes(2);
    stop();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
