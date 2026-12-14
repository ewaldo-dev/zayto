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
    expect(getByText("Naschrijven")).toBeTruthy();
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

    await fireEvent.press(getByText("Naschrijven"));
    expect(onSelectStage).toHaveBeenCalledWith("copy");

    await fireEvent.press(getByText("Vrij"));
    expect(onSelectStage).toHaveBeenCalledWith("freehand");
  });

  test("marks completed stage accessibility label and replaces its step number", async () => {
    const { getByRole, queryByText } = await render(
      <WritingStageStepper
        activeStage="copy"
        completedStages={new Set<WritingStage>(["guided"])}
        onSelectStage={jest.fn()}
      />
    );

    expect(getByRole("tab", { name: "Stap 1: Overtekenen (voltooid)" })).toBeTruthy();
    expect(getByRole("tab", { name: "Stap 2: Naschrijven", selected: true })).toBeTruthy();
    expect(queryByText("1")).toBeNull();
    expect(queryByText("2")).toBeTruthy();
    expect(queryByText("3")).toBeTruthy();
  });
});
