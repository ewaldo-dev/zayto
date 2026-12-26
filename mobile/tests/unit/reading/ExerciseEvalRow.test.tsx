import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { ExerciseEvalRow } from "../../../src/features/reading/components/ExerciseEvalRow";

jest.mock("lucide-react-native", () => ({
  CheckCircle2: () => null,
  RotateCcw: () => null,
}));

describe("ExerciseEvalRow", () => {
  it("renders Nog oefenen before Begrepen", async () => {
    const { getAllByRole } = await render(<ExerciseEvalRow onSelect={jest.fn()} />);
    const labels = getAllByRole("button").map((b) => b.props.accessibilityLabel);
    expect(labels).toEqual(["Nog oefenen", "Begrepen"]);
  });

  it("reflects the selected status and calls onSelect", async () => {
    const onSelect = jest.fn();
    const { getByLabelText } = await render(
      <ExerciseEvalRow status="understood" onSelect={onSelect} />
    );

    expect(getByLabelText("Begrepen").props.accessibilityState).toMatchObject({ selected: true });
    expect(getByLabelText("Nog oefenen").props.accessibilityState).toMatchObject({
      selected: false,
    });

    await fireEvent.press(getByLabelText("Nog oefenen"));
    await fireEvent.press(getByLabelText("Begrepen"));
    expect(onSelect).toHaveBeenNthCalledWith(1, "practice");
    expect(onSelect).toHaveBeenNthCalledWith(2, "understood");
  });
});
