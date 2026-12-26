import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { ExerciseSummaryHeader } from "../../../src/features/reading/components/ExerciseSummaryHeader";
import type { ReadingScriptMode } from "../../../src/core/db/repositories";

jest.mock("lucide-react-native", () => ({
  Filter: () => null,
  Languages: () => null,
  Layers: () => null,
  List: () => null,
  Play: () => null,
  Type: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const overall = {
  totalItems: 10,
  understoodCount: 4,
  practiceCount: 1,
  progressPct: 40,
};

const tabs = [
  {
    key: "A",
    shortLabelNl: "Begrip",
    titleNl: "Begrip",
    levelLabelNl: "makkelijk",
    understoodCount: 2,
    totalCount: 5,
    estimatedMinutes: 3,
    exercises: [],
  },
];

function renderHeader(scriptMode: ReadingScriptMode, onResume = jest.fn()) {
  return render(
    <ExerciseSummaryHeader
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      overall={overall as any}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tabs={tabs as any}
      activeTab="A"
      onSelectTab={jest.fn()}
      filterMode="all"
      onToggleFilter={jest.fn()}
      scriptMode={scriptMode}
      onCycleScriptMode={jest.fn()}
      showNl
      onToggleShowNl={jest.fn()}
      displayMode="list"
      onToggleDisplayMode={jest.fn()}
      canResume
      onResume={onResume}
    />
  );
}

describe("ExerciseSummaryHeader", () => {
  it.each([
    ["both", "Schriftweergave: Beide schriften"],
    ["serto", "Schriftweergave: Alleen Serto"],
    ["latin", "Schriftweergave: Alleen Latijn"],
  ] as const)("labels the script cycle button for %s", async (mode, label) => {
    const { getByLabelText } = await renderHeader(mode);
    const button = getByLabelText(label);
    expect(button.props.accessibilityHint).toContain("Serto");
    expect(button.props.accessibilityState.selected).toBeUndefined();
  });

  it("does not truncate tab labels to one line", async () => {
    const { getByText } = await renderHeader("both");
    expect(getByText("Begrip").props.numberOfLines).toBeUndefined();
    expect(getByText("2/5 (makkelijk)").props.numberOfLines).toBeUndefined();
  });

  it("calls onResume from the shared button", async () => {
    const onResume = jest.fn();
    const { getByLabelText } = await renderHeader("both", onResume);
    await fireEvent.press(getByLabelText("Ga verder waar je was"));
    expect(onResume).toHaveBeenCalledTimes(1);
  });
});
