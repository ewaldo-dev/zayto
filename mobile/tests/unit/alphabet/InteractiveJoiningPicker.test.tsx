import { fireEvent, render } from "@testing-library/react-native";
import { InteractiveJoiningPicker } from "../../../src/features/alphabet/components/InteractiveJoiningPicker";
import { buildLetterJoiningForms } from "../../../src/features/alphabet/model/alphabetHubModel";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  MoveLeft: () => null,
}));

describe("InteractiveJoiningPicker", () => {
  test("shows all 4 RTL tabs starting on Los and reports selection cleanly", async () => {
    const model = buildLetterJoiningForms({
      sertoIsolated: "ܒ",
      joiningType: "dual",
    });
    const onSelectIndex = jest.fn();

    const { getByText, queryByText } = await render(
      <InteractiveJoiningPicker
        model={model}
        selectedIndex={0}
        visitedIndices={[0]}
        onSelectIndex={onSelectIndex}
      />
    );

    expect(getByText("Rechts naar links")).toBeTruthy();
    expect(getByText("Verbindingsvormen (1/4)")).toBeTruthy();
    expect(getByText("Los")).toBeTruthy();
    expect(getByText("Begin")).toBeTruthy();
    expect(getByText("Midden")).toBeTruthy();
    expect(getByText("Einde")).toBeTruthy();
    expect(queryByText("VORM")).toBeNull();

    await fireEvent.press(getByText("Begin"));
    expect(onSelectIndex).toHaveBeenCalledWith(1);

    await fireEvent.press(getByText("Einde"));
    expect(onSelectIndex).toHaveBeenCalledWith(3);
  });

  test("renders 2 RTL tabs for right-only letters", async () => {
    const model = buildLetterJoiningForms({
      sertoIsolated: "ܐ",
      joiningType: "right_only",
    });

    const { getByText } = await render(<InteractiveJoiningPicker model={model} />);

    expect(getByText("Verbindingsvormen (1/2)")).toBeTruthy();
    expect(getByText("Los / begin")).toBeTruthy();
    expect(getByText("Midden / einde")).toBeTruthy();
  });
});
