import { fireEvent, render } from "@testing-library/react-native";
import { WritingStageStepper } from "../../../src/features/writing/components/WritingStageStepper";
import { WritingStage } from "../../../src/features/writing/model/writingTypes";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
}));

describe("WritingStageStepper", () => {
  test("renders all three Dutch stage labels without numeric prefixes", async () => {
    const { getByText, queryByText } = await render(
      <WritingStageStepper
        activeStage="guided"
        completedStages={new Set<WritingStage>()}
        onSelectStage={jest.fn()}
      />
    );

    expect(getByText("Overtekenen")).toBeTruthy();
    expect(getByText("Vervagend")).toBeTruthy();
    expect(getByText("Vrij")).toBeTruthy();
    expect(queryByText("1. Overtekenen")).toBeNull();
  });

  test("invokes onSelectStage with the tapped stage key", async () => {
    const onSelectStage = jest.fn();
    const { getByText } = await render(
      <WritingStageStepper
        activeStage="guided"
        completedStages={new Set<WritingStage>(["guided"])}
        onSelectStage={onSelectStage}
      />
    );

    await fireEvent.press(getByText("Vervagend"));
    expect(onSelectStage).toHaveBeenCalledWith("faded");

    await fireEvent.press(getByText("Vrij"));
    expect(onSelectStage).toHaveBeenCalledWith("freehand");
  });

  test("marks completed stage accessibility label and replaces its step number", async () => {
    const { getByRole, queryByText } = await render(
      <WritingStageStepper
        activeStage="faded"
        completedStages={new Set<WritingStage>(["guided"])}
        onSelectStage={jest.fn()}
      />
    );

    expect(getByRole("tab", { name: "Stap 1: Overtekenen (voltooid)" })).toBeTruthy();
    expect(getByRole("tab", { name: "Stap 2: Vervagend", selected: true })).toBeTruthy();
    expect(queryByText("1")).toBeNull();
    expect(queryByText("2")).toBeTruthy();
    expect(queryByText("3")).toBeTruthy();
  });
});
