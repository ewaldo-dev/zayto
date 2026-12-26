import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import {
  SilentCheckOptionItem,
  SilentCheckOptions,
} from "../../../src/components/exercises/SilentCheckOptions";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";

jest.mock("lucide-react-native", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    CheckCircle2: () => React.createElement(View, { testID: "icon-correct" }),
    XCircle: () => React.createElement(View, { testID: "icon-wrong" }),
  };
});

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const OPTIONS: SilentCheckOptionItem[] = [
  { id: "opt_correct", label: "Hallo / Vrede", isCorrect: true },
  { id: "opt_wrong", label: "Dank je wel", isCorrect: false },
];

describe("SilentCheckOptions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders question and options with wrap-safe text styling", async () => {
    const { getByText, getAllByRole } = await render(
      <SilentCheckOptions
        questionNl="Stille check: wat betekent dit woord?"
        options={OPTIONS}
        selectedId={null}
        onSelect={jest.fn()}
      />
    );

    expect(getByText("Stille check: wat betekent dit woord?")).toBeTruthy();
    const correctLabel = getByText("Hallo / Vrede");
    const labelStyle = StyleSheet.flatten(correctLabel.props.style);
    expect(labelStyle.flex).toBe(1);
    expect(labelStyle.flexShrink).toBe(1);

    const buttons = getAllByRole("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0].props.accessibilityState).toEqual({ disabled: false, selected: false });
    expect(buttons[1].props.accessibilityState).toEqual({ disabled: false, selected: false });
  });

  test("triggers a single selection haptic and calls onSelect on first pick", async () => {
    const onSelect = jest.fn();
    const { getByText } = await render(
      <SilentCheckOptions
        questionNl="Stille check: wat betekent dit woord?"
        options={OPTIONS}
        selectedId={null}
        onSelect={onSelect}
      />
    );

    await fireEvent.press(getByText("Hallo / Vrede"));
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("opt_correct");
  });

  test("disables all options and shows result icons after selection", async () => {
    const onSelect = jest.fn();
    const { getAllByRole, getByTestId, queryByTestId } = await render(
      <SilentCheckOptions
        questionNl="Stille check: wat betekent dit woord?"
        options={OPTIONS}
        selectedId="opt_wrong"
        onSelect={onSelect}
      />
    );

    const buttons = getAllByRole("button");
    expect(buttons[0].props.accessibilityState).toEqual({ disabled: true, selected: false });
    expect(buttons[1].props.accessibilityState).toEqual({ disabled: true, selected: true });
    expect(getByTestId("icon-correct")).toBeTruthy();
    expect(getByTestId("icon-wrong")).toBeTruthy();
    expect(queryByTestId("icon-missing")).toBeNull();

    // Even if onPress is invoked directly after selection, the early guard blocks duplicate calls.
    buttons[0].props.onPress?.();
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });
});
