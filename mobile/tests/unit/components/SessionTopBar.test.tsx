import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SessionTopBar } from "@suryoye-ui";

describe("SessionTopBar", () => {
  test("renders SmoothProgressBar with fullWidth and locked 8dp height inside progressWrap", async () => {
    const { getByRole } = await render(
      <SessionTopBar progressPct={40} onClose={jest.fn()} closeIcon="back" />
    );

    const progressBar = getByRole("progressbar");
    const flatStyle = StyleSheet.flatten(progressBar.props.style) as {
      flex?: number;
      width?: string;
      height?: number;
      minHeight?: number;
      maxHeight?: number;
    };

    expect(flatStyle.flex).toBeUndefined();
    expect(flatStyle.width).toBe("100%");
    expect(flatStyle.height).toBe(8);
    expect(flatStyle.minHeight).toBe(8);
    expect(flatStyle.maxHeight).toBe(8);
    expect(progressBar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 40 });
  });

  test("invokes onClose and renders optional rightSlot and statusStrip", async () => {
    const onClose = jest.fn();
    const { getByRole, getByText } = await render(
      <SessionTopBar
        progressPct={25}
        onClose={onClose}
        closeAccessibilityLabel="Sluiten"
        rightSlot={<Text>Geluid</Text>}
        statusStrip={<Text>Spreken uit</Text>}
      />
    );

    fireEvent.press(getByRole("button", { name: "Sluiten" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(getByText("Geluid")).toBeTruthy();
    expect(getByText("Spreken uit")).toBeTruthy();
  });
});
