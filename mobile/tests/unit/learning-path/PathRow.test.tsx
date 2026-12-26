import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import {
  PathExamLockedMeta,
  PathRow,
  PathRowTag,
} from "../../../src/features/learning-path/components/PathRow";

jest.mock("lucide-react-native", () => ({
  Lock: () => null,
}));

describe("PathRow", () => {
  test("wraps long titles without numberOfLines and keeps title and subtitle as siblings", async () => {
    const onPress = jest.fn();
    const { getByText, getByRole } = await render(
      <PathRow
        title="Over je familie vertellen en begroetingen oefenen"
        subtitle="Verhaal (90%)"
        subtitleTone="olive"
        density="compact"
        trailing={<PathRowTag label="95%" tone="olive" compact />}
        onPress={onPress}
      />
    );

    const titleNode = getByText("Over je familie vertellen en begroetingen oefenen");
    const subtitleNode = getByText("Verhaal (90%)");
    expect(titleNode.props.numberOfLines).toBeUndefined();
    expect(subtitleNode.props.numberOfLines).toBeUndefined();
    expect(titleNode.parent).toBe(subtitleNode.parent);
    expect(StyleSheet.flatten(titleNode.props.style)).toMatchObject({
      flexShrink: 1,
      minWidth: 0,
    });

    fireEvent.press(getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("provides visual pressed-opacity feedback on dimmed locked rows", async () => {
    const onPress = jest.fn();
    const { getByRole, getByText } = await render(
      <PathRow
        title="Vergrendeld hoofdstuk"
        dimmed
        trailing={<PathExamLockedMeta />}
        onPress={onPress}
      />
    );

    const button = getByRole("button");
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ opacity: 0.65 });
    expect(getByText("20 vragen")).toBeTruthy();

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("aligns trailing content with the first line via flex-start row layout", async () => {
    const { getByRole } = await render(
      <PathRow
        title="Fasetoets 2: Eerste zinnen"
        trailing={<PathRowTag label="Start" tone="primary" />}
        onPress={jest.fn()}
      />
    );

    const rowStyle = StyleSheet.flatten(getByRole("button").props.style);
    expect(rowStyle).toMatchObject({
      flexDirection: "row",
      alignItems: "flex-start",
    });
  });
});
