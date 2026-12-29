import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { ScriptModeSheet } from "../../../src/features/settings/components/ScriptModeSheet";
import { SCRIPT_MODE_SCOPE_HINT_NL } from "../../../src/core/config/learningPreferencesCopy";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../../../src/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => ({
    keyboardHeight: 0,
    isKeyboardVisible: false,
    keyboardHeightSv: { value: 0 },
    containerRef: { current: null },
    rootRef: { current: null },
    onContainerLayout: jest.fn(),
  }),
}));

describe("ScriptModeSheet", () => {
  test("renders the scope hint and all three script display options with radio selection", async () => {
    const { getByText, getAllByRole } = await render(
      <ScriptModeSheet
        visible
        scriptMode="dual"
        onSelectScriptMode={jest.fn()}
        onClose={jest.fn()}
      />
    );

    expect(getByText("Schrift in lessen")).toBeTruthy();
    expect(getByText(SCRIPT_MODE_SCOPE_HINT_NL)).toBeTruthy();
    expect(getByText("Serto + Latijn")).toBeTruthy();
    expect(getByText("Serto met Latijnse uitspraak eronder")).toBeTruthy();
    expect(getByText("Alleen Serto")).toBeTruthy();
    expect(getByText("Serto zonder Latijnse uitspraak")).toBeTruthy();
    expect(getByText("Alleen Latijn")).toBeTruthy();
    expect(getByText("Surayt in Latijnse letters")).toBeTruthy();

    const radios = getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(radios[0].props.accessibilityState).toMatchObject({ selected: true });
    expect(radios[1].props.accessibilityState).toMatchObject({ selected: false });
    expect(radios[2].props.accessibilityState).toMatchObject({ selected: false });
  });

  test("calls onSelectScriptMode with the pressed mode and supports closing", async () => {
    const onSelectScriptMode = jest.fn();
    const onClose = jest.fn();
    const { getByText, getByLabelText } = await render(
      <ScriptModeSheet
        visible
        scriptMode="dual"
        onSelectScriptMode={onSelectScriptMode}
        onClose={onClose}
      />
    );

    await fireEvent.press(getByText("Alleen Serto"));
    expect(onSelectScriptMode).toHaveBeenLastCalledWith("serto_only");

    await fireEvent.press(getByText("Alleen Latijn"));
    expect(onSelectScriptMode).toHaveBeenLastCalledWith("latin_only");

    await fireEvent.press(getByText("Serto + Latijn"));
    expect(onSelectScriptMode).toHaveBeenLastCalledWith("dual");

    await fireEvent.press(getByLabelText("Sluiten"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("renders nothing when visible is false", async () => {
    const { queryByText } = await render(
      <ScriptModeSheet
        visible={false}
        scriptMode="dual"
        onSelectScriptMode={jest.fn()}
        onClose={jest.fn()}
      />
    );

    expect(queryByText("Schrift in lessen")).toBeNull();
  });
});
