import React from "react";
import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { AppErrorView } from "../../../src/components/errors/AppErrorView";
import { LEGAL_URLS } from "../../../src/core/config/legalUrls";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaInsetsContext: jest
    .requireActual<typeof import("react")>("react")
    .createContext({ top: 0, right: 0, bottom: 0, left: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  ExternalLink: () => null,
  RotateCcw: () => null,
}));

describe("AppErrorView", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders Dutch copy and triggers onRetry when pressing the retry button", async () => {
    const onRetry = jest.fn();

    const { getByText, queryByText } = await render(
      <AppErrorView
        title="De database kon niet worden geladen"
        description="Zayto kon het lesmateriaal op dit toestel niet openen."
        onRetry={onRetry}
      />
    );

    expect(getByText("De database kon niet worden geladen")).toBeTruthy();
    expect(getByText("Zayto kon het lesmateriaal op dit toestel niet openen.")).toBeTruthy();
    expect(queryByText("Hulp en contact")).toBeNull();

    await fireEvent.press(getByText("Opnieuw proberen"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("opens LEGAL_URLS.support when showSupportLink is enabled", async () => {
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);

    const { getByText } = await render(
      <AppErrorView
        title="Er ging iets mis"
        description="Probeer het opnieuw."
        onRetry={jest.fn()}
        showSupportLink
      />
    );

    await fireEvent.press(getByText("Hulp en contact"));
    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.support);
  });

  it("shows a Dutch inline message if opening the support URL fails", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("No browser"));
    jest.spyOn(console, "warn").mockImplementation(() => {});

    const { getByText } = await render(
      <AppErrorView
        title="Er ging iets mis"
        description="Probeer het opnieuw."
        onRetry={jest.fn()}
        showSupportLink
      />
    );

    await fireEvent.press(getByText("Hulp en contact"));
    await waitFor(() => {
      expect(
        getByText("De supportpagina kon niet worden geopend. Probeer het later opnieuw.")
      ).toBeTruthy();
    });
  });

  it("omits custom fontFamily when fontsLoaded is false", async () => {
    const { getByText } = await render(
      <AppErrorView
        title="Database fout"
        description="Beschrijving"
        onRetry={jest.fn()}
        fontsLoaded={false}
      />
    );

    const titleNode = getByText("Database fout");
    const styles = Array.isArray(titleNode.props.style)
      ? Object.assign({}, ...titleNode.props.style)
      : titleNode.props.style;
    expect(styles.fontFamily).toBeUndefined();
  });
});
