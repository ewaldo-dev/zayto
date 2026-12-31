import { render, within } from "@testing-library/react-native";
import { DailyGoalPicker } from "../../../src/components/shell/DailyGoalPicker";

test("shows one olive more for every heavier goal", async () => {
  const view = await render(<DailyGoalPicker value="calm" onChange={jest.fn()} />);
  const counts = view
    .getAllByRole("radio")
    .map(
      (row) =>
        within(row).getAllByTestId("olive-twig-fruit", { includeHiddenElements: true }).length
    );
  expect(counts).toEqual([1, 2, 3]);
});
