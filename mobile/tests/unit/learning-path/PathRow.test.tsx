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

  test("does not render a button role when onPress is omitted", async () => {
    const { queryByRole, getByText } = await render(
      <PathRow
        title="Vergrendeld hoofdstuk"
        dimmed
        trailing={<PathExamLockedMeta />}
      />
    );

    expect(queryByRole("button")).toBeNull();
    expect(getByText("Vergrendeld hoofdstuk")).toBeTruthy();
    expect(getByText("20 vragen")).toBeTruthy();
  });

  test("supports disabled state without firing onPress", async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <PathRow title="Uitgeschakeld" disabled onPress={onPress} />
    );

    const button = getByRole("button");
    expect(button.props.accessibilityState).toEqual({ disabled: true });
    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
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
