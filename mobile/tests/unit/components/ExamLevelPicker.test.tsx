import { fireEvent, render } from "@testing-library/react-native";
import { ExamLevelPicker } from "../../../src/components/shell/ExamLevelPicker";
import { EXAM_LEVELS, getRequiredCorrect } from "../../../src/core/config/examLevelOptions";

const hidden = { includeHiddenElements: true };

describe("ExamLevelPicker", () => {
  test("shows one, two, and three stars with the chosen level checked", async () => {
    const onChange = jest.fn();
    const view = await render(<ExamLevelPicker value="normal" onChange={onChange} />);
    expect(view.getAllByTestId("star-cluster-star", hidden)).toHaveLength(6);
    expect(view.getByRole("radio", { name: /Normaal/ }).props.accessibilityState.checked).toBe(
      true
    );
    await fireEvent.press(view.getByText("Streng (90%)"));
    expect(onChange).toHaveBeenCalledWith("strict");
  });

  test.each([12, 20, 24])("counts like the exam of %d questions", async (questionCount) => {
    const view = await render(
      <ExamLevelPicker value="normal" questionCount={questionCount} onChange={jest.fn()} />
    );
    for (const level of EXAM_LEVELS) {
      const line = view.getByText(
        `${getRequiredCorrect(level, questionCount)} van de ${questionCount} goed`
      );
      expect(line.props.numberOfLines).toBeUndefined();
    }
    expect(view.queryByText(/Voorbeeld/)).toBeNull();
  });

  test("explains the example of a chapter exam when no exam is at hand", async () => {
    const view = await render(<ExamLevelPicker value="normal" onChange={jest.fn()} />);
    expect(view.getByText("9 van de 12 goed")).toBeTruthy();
    expect(view.getByText("Voorbeeld: een hoofdstuktoets van 12 vragen.")).toBeTruthy();
  });
});
