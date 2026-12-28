import React from "react";
import { StyleSheet, Text } from "react-native";
import { render } from "@testing-library/react-native";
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
});
