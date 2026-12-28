import React from "react";
import { Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  RootErrorBoundary,
  RootErrorCatcher,
} from "../../../src/components/errors/RootErrorBoundary";
import { captureUnhandledError } from "../../../src/features/feedback/engine/sentrySetup";

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  captureUnhandledError: jest.fn(),
}));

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

function BrokenChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("SECRET_INTERNAL_STACK_DETAIL");
  }
  return <Text>App werkt weer</Text>;
}

describe("RootErrorBoundary", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    (captureUnhandledError as jest.Mock).mockClear();
  });

  it("logs the error, forwards it to Sentry helper, hides raw error text, and calls retry when pressed", async () => {
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const retry = jest.fn(() => Promise.resolve());
    const err = new Error("RAW_ENG_FAILURE");

    const { getByText, queryByText } = await render(
      <RootErrorBoundary error={err} retry={retry} />
    );

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "Unhandled route render error:",
      expect.any(Error)
    );
    expect(captureUnhandledError).toHaveBeenCalledWith(err, "route");
    expect(getByText("Er ging iets mis")).toBeTruthy();
    expect(getByText("Hulp en contact")).toBeTruthy();
    expect(queryByText(/RAW_ENG_FAILURE/)).toBeNull();

    await fireEvent.press(getByText("Opnieuw proberen"));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("catches root render errors in RootErrorCatcher, forwards to Sentry helper, and recovers on retry", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    let shouldThrow = true;

    function DynamicChild() {
      return <BrokenChild shouldThrow={shouldThrow} />;
    }

    const { getByText, queryByText } = await render(
      <RootErrorCatcher>
        <DynamicChild />
      </RootErrorCatcher>
    );

    expect(captureUnhandledError).toHaveBeenCalledWith(expect.any(Error), "root");
    expect(getByText("Er ging iets mis")).toBeTruthy();
    expect(queryByText(/SECRET_INTERNAL_STACK_DETAIL/)).toBeNull();

    shouldThrow = false;
    await fireEvent.press(getByText("Opnieuw proberen"));
    expect(getByText("App werkt weer")).toBeTruthy();
  });
});
