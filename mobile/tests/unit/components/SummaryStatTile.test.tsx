import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { SummaryStatTile, SummaryStatTone } from "@suryoye-ui";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

describe("SummaryStatTile", () => {
  const theme = buildSuryoyeTheme("light");

  test.each<[SummaryStatTone, string]>([
    ["olive", theme.oliveText],
    ["primary", theme.primaryText],
    ["saffron", theme.saffronText],
    ["neutral", theme.textPrimary],
  ])(
    "renders %s tone with WCAG AA tokens and accessible grouping",
    async (tone, expectedValueColor) => {
      const { getByText } = await render(
        <SummaryStatTile value="+120 XP" label="Woorden en tekens" tone={tone} />
      );

      const valueNode = getByText("+120 XP");
      const labelNode = getByText("Woorden en tekens");
      const tileNode = valueNode.parent;

      expect(tileNode?.props.accessible).toBe(true);
      expect(valueNode.props.numberOfLines).toBe(1);
      expect(valueNode.props.adjustsFontSizeToFit).toBe(true);
      expect(valueNode.props.minimumFontScale).toBe(0.75);
      expect(labelNode.props.numberOfLines).toBeUndefined();

      const tileStyle = StyleSheet.flatten(tileNode?.props.style) as {
        justifyContent?: string;
      };
      const valueStyle = StyleSheet.flatten(valueNode.props.style) as {
        color?: string;
        fontVariant?: string[];
      };
      const labelStyle = StyleSheet.flatten(labelNode.props.style) as { color?: string };

      expect(tileStyle.justifyContent).toBe("flex-start");
      expect(valueStyle.color).toBe(expectedValueColor);
      expect(valueStyle.fontVariant).toEqual(["tabular-nums"]);
      expect(labelStyle.color).toBe(theme.textSecondary);
    }
  );

  test("applies compact sizing when requested", async () => {
    const { getByText } = await render(<SummaryStatTile value="12/12" label="Goed" compact />);

    const valueStyle = StyleSheet.flatten(getByText("12/12").props.style) as { fontSize?: number };
    const labelStyle = StyleSheet.flatten(getByText("Goed").props.style) as { fontSize?: number };

    expect(valueStyle.fontSize).toBe(18);
    expect(labelStyle.fontSize).toBe(11);
  });
});
