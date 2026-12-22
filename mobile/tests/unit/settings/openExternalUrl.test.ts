import { Linking, Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { openExternalUrl, openThemedExternalUrl } from "../../../src/core/utils/openExternalUrl";

describe("openExternalUrl", () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs });
  });

  test("opens https URLs in expo-web-browser with chrome colors on native", async () => {
    const result = await openExternalUrl("https://ewaldo-dev.github.io/zayto/privacy/", {
      toolbarColor: "#FAF6F0",
      controlsColor: "#8C1D24",
    });

    expect(result).toBe(true);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      "https://ewaldo-dev.github.io/zayto/privacy/",
      expect.objectContaining({
        toolbarColor: "#FAF6F0",
        controlsColor: "#8C1D24",
      })
    );
  });

  test("openThemedExternalUrl maps theme colors to browser chrome options", async () => {
    const result = await openThemedExternalUrl("https://ewaldo-dev.github.io/zayto/support/", {
      surfaceElevated: "#FFFFFF",
      primaryText: "#8C1D24",
    });

    expect(result).toBe(true);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      "https://ewaldo-dev.github.io/zayto/support/",
      expect.objectContaining({
        toolbarColor: "#FFFFFF",
        controlsColor: "#8C1D24",
      })
    );
  });

  test("uses Linking.openURL on web and for mailto links", async () => {
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);

    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
    await openExternalUrl("https://ewaldo-dev.github.io/zayto/support/");
    expect(openUrlSpy).toHaveBeenCalledWith("https://ewaldo-dev.github.io/zayto/support/");
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();

    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    await openExternalUrl("mailto:zayto.support@gmail.com");
    expect(openUrlSpy).toHaveBeenCalledWith("mailto:zayto.support@gmail.com");
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  test("does not retry Linking.openURL twice when web or mailto opening fails", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no handler"));

    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
    expect(await openExternalUrl("https://ewaldo-dev.github.io/zayto/support/")).toBe(false);
    expect(openUrlSpy).toHaveBeenCalledTimes(1);

    openUrlSpy.mockClear();
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    expect(await openExternalUrl("mailto:zayto.support@gmail.com")).toBe(false);
    expect(openUrlSpy).toHaveBeenCalledTimes(1);
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });

  test("blocks rapid duplicate taps while a browser open is in flight", async () => {
    let resolveOpen!: () => void;
    (WebBrowser.openBrowserAsync as jest.Mock).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOpen = () => resolve({ type: "opened" });
        })
    );

    const first = openExternalUrl("https://textbook.surayt.com");
    const second = await openExternalUrl("https://textbook.surayt.com");
    expect(second).toBe(false);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1);

    resolveOpen();
    expect(await first).toBe(true);
  });

  test("expires a hanging in-flight lock after 600 ms without letting it clear a newer attempt", async () => {
    let now = 10_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);

    let resolveFirst!: () => void;
    let resolveSecond!: () => void;
    (WebBrowser.openBrowserAsync as jest.Mock)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = () => resolve({ type: "opened" });
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = () => resolve({ type: "opened" });
          })
      );

    const first = openExternalUrl("https://textbook.surayt.com");
    now += 650;
    const second = openExternalUrl("https://corpus.surayt.com");
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(2);

    // Resolving the stale first attempt must not clear the active second attempt lock.
    resolveFirst();
    expect(await first).toBe(true);
    expect(await openExternalUrl("https://morephrem.com")).toBe(false);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(2);

    resolveSecond();
    expect(await second).toBe(true);
  });

  test("falls back to Linking.openURL if expo-web-browser rejects", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    (WebBrowser.openBrowserAsync as jest.Mock).mockRejectedValueOnce(new Error("no browser"));

    const result = await openExternalUrl("https://textbook.surayt.com");
    expect(result).toBe(true);
    expect(openUrlSpy).toHaveBeenCalledWith("https://textbook.surayt.com");
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
