import { Linking, Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { openExternalUrl } from "../../../src/core/utils/openExternalUrl";

describe("openExternalUrl", () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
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

    openUrlSpy.mockRestore();
  });

  test("ignores rapid duplicate taps while a browser open is in flight", async () => {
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

  test("falls back to Linking.openURL if expo-web-browser rejects", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    (WebBrowser.openBrowserAsync as jest.Mock).mockRejectedValueOnce(new Error("no browser"));

    const result = await openExternalUrl("https://textbook.surayt.com");
    expect(result).toBe(true);
    expect(openUrlSpy).toHaveBeenCalledWith("https://textbook.surayt.com");

    openUrlSpy.mockRestore();
    warnSpy.mockRestore();
  });
});
