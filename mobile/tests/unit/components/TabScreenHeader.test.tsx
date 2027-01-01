import React from "react";
import { StyleSheet, Text } from "react-native";
import { render } from "@testing-library/react-native";
import { TabScreenHeader } from "@suryoye-ui";

describe("TabScreenHeader", () => {
  test("marks the title as a header in a 44dp row without its own horizontal gutter", async () => {
    const { getByRole } = await render(<TabScreenHeader title="Leerpad" />);
    const title = getByRole("header");
    const row = title.parent;
    const container = row?.parent;

    expect(title.props.children).toBe("Leerpad");
    // With flexWrap the line only centres in the 44dp row through alignContent, which keeps a
    // 36dp button on the right level with the one on Start.
    expect(StyleSheet.flatten(row?.props.style)).toMatchObject({
      minHeight: 44,
      alignContent: "center",
    });

    const containerStyle = StyleSheet.flatten(container?.props.style);
    expect(containerStyle.paddingTop).toBe(10);
    expect(containerStyle.paddingHorizontal).toBeUndefined();
    expect(containerStyle.paddingLeft).toBeUndefined();
    expect(containerStyle.paddingRight).toBeUndefined();
  });

  test("renders subtitle, right slot and children only when provided", async () => {
    const { queryByText, rerender } = await render(<TabScreenHeader title="Oefenen" />);

    expect(queryByText("Herhaal je woorden")).toBeNull();
    expect(queryByText("Rechts")).toBeNull();
    expect(queryByText("Tabs")).toBeNull();

    await rerender(
      <TabScreenHeader title="Oefenen" subtitle="Herhaal je woorden" right={<Text>Rechts</Text>}>
        <Text>Tabs</Text>
      </TabScreenHeader>
    );

    expect(queryByText("Herhaal je woorden")).toBeTruthy();
    expect(queryByText("Rechts")).toBeTruthy();
    expect(queryByText("Tabs")).toBeTruthy();
  });
});
