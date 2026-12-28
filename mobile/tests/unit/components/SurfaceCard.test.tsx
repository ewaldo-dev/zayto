import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SurfaceCard } from "@suryoye-ui";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

describe("SurfaceCard", () => {
  const theme = buildSuryoyeTheme("light");

  test("defaults to elevated tone, md padding (16), and radius 16", async () => {
    const { getByText } = await render(
      <SurfaceCard>
        <Text>Inhoud</Text>
      </SurfaceCard>
    );

    const cardStyle = StyleSheet.flatten(getByText("Inhoud").parent?.props.style);
    expect(cardStyle).toMatchObject({
      backgroundColor: theme.surfaceElevated,
      borderColor: theme.border,
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
    });
    expect(cardStyle.overflow).toBeUndefined();
  });

  test("supports surface tone, sm/lg padding, and custom style override", async () => {
    const { getByText, rerender } = await render(
      <SurfaceCard tone="surface" padding="sm" style={{ marginTop: 12 }}>
        <Text>Compact</Text>
      </SurfaceCard>
    );

    expect(StyleSheet.flatten(getByText("Compact").parent?.props.style)).toMatchObject({
      backgroundColor: theme.surface,
      padding: 12,
      marginTop: 12,
    });

    await rerender(
      <SurfaceCard padding="lg">
        <Text>Ruim</Text>
      </SurfaceCard>
    );

    expect(StyleSheet.flatten(getByText("Ruim").parent?.props.style)).toMatchObject({
      backgroundColor: theme.surfaceElevated,
      padding: 20,
    });
  });

  test("applies overflow hidden automatically when padding is none", async () => {
    const { getByTestId } = await render(
      <SurfaceCard testID="none-card" padding="none">
        <Text>Edge to edge</Text>
      </SurfaceCard>
    );

    expect(StyleSheet.flatten(getByTestId("none-card").props.style)).toMatchObject({
      padding: 0,
      overflow: "hidden",
    });
  });

  test("supports pressable mode with style forwarding, accessibilityState, and disabled tokens", async () => {
    const onPress = jest.fn();
    const { getByTestId, rerender } = await render(
      <SurfaceCard
        testID="press-card"
        onPress={onPress}
        accessibilityLabel="Open sectie"
        style={{ flex: 1, flexDirection: "row" }}
      >
        <Text>Tik hier</Text>
      </SurfaceCard>
    );

    const card = getByTestId("press-card");
    expect(card.props.accessibilityRole).toBe("button");
    expect(card.props.accessibilityLabel).toBe("Open sectie");
    expect(card.props.accessibilityState).toEqual({ disabled: false });
    expect(StyleSheet.flatten(card.props.style)).toMatchObject({
      flex: 1,
      flexDirection: "row",
      backgroundColor: theme.surfaceElevated,
      borderColor: theme.border,
      borderRadius: 16,
    });

    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(
      <SurfaceCard
        testID="press-card"
        onPress={onPress}
        disabled
        accessibilityLabel="Open sectie"
      >
        <Text>Uitgeschakeld</Text>
      </SurfaceCard>
    );

    const disabledCard = getByTestId("press-card");
    expect(disabledCard.props.accessibilityState).toEqual({ disabled: true });
    expect(StyleSheet.flatten(disabledCard.props.style)).toMatchObject({
      backgroundColor: theme.disabledSurface,
      borderColor: theme.border,
    });
    expect(StyleSheet.flatten(disabledCard.props.style).opacity).toBeUndefined();
  });

  test("sets accessible only on static cards when accessibilityLabel is provided", async () => {
    const { getByTestId, rerender } = await render(
      <SurfaceCard testID="static-card">
        <Text>Gewoon</Text>
      </SurfaceCard>
    );

    expect(getByTestId("static-card").props.accessible).toBeUndefined();

    await rerender(
      <SurfaceCard testID="static-card" accessibilityLabel="Samenvatting">
        <Text>Gewoon</Text>
      </SurfaceCard>
    );

    expect(getByTestId("static-card").props.accessible).toBe(true);
    expect(getByTestId("static-card").props.accessibilityLabel).toBe("Samenvatting");
  });
});
