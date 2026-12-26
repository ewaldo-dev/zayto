import React from "react";
import { StyleSheet, View } from "react-native";
import { render } from "@testing-library/react-native";
import { ResultHero } from "../../../src/components/suryoye-ui/ResultHero";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

describe("ResultHero", () => {
  const theme = buildSuryoyeTheme("light");

  test("renders header title, optional kicker, subtitle, children, and hides decorative icon", async () => {
    const { getByRole, getByText, getByTestId } = await render(
      <ResultHero
        icon={<View testID="hero-icon" />}
        kicker="VERHAAL AFGEROND"
        title="Het gezin aan tafel"
        subtitle="2 van 2 begripsvragen goed"
        tone="olive"
        size="lg"
        bordered
      >
        <View testID="hero-child" />
      </ResultHero>
    );

    const header = getByRole("header");
    expect(header.props.children).toBe("Het gezin aan tafel");
    expect(header.props.numberOfLines).toBeUndefined();
    expect(getByText("VERHAAL AFGEROND")).toBeTruthy();
    expect(getByText("2 van 2 begripsvragen goed")).toBeTruthy();
    expect(getByTestId("hero-child")).toBeTruthy();

    const badgeWrapper = getByTestId("hero-icon", { includeHiddenElements: true }).parent;
    expect(badgeWrapper?.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(badgeWrapper?.props.accessibilityElementsHidden).toBe(true);
    const badgeStyle = StyleSheet.flatten(badgeWrapper?.props.style) as {
      width?: number;
      height?: number;
      backgroundColor?: string;
      borderWidth?: number;
      borderColor?: string;
    };
    expect(badgeStyle.width).toBe(80);
    expect(badgeStyle.height).toBe(80);
    expect(badgeStyle.backgroundColor).toBe(theme.oliveSoft);
    expect(badgeStyle.borderWidth).toBe(1.5);
    expect(badgeStyle.borderColor).toBe(theme.olive);
  });

  test.each([
    ["primary", theme.primarySoft, theme.primaryText, 72],
    ["saffron", theme.goldSoft, theme.saffronText, 60],
    ["terracotta", theme.terracottaSoft, theme.terracottaText, 72],
  ] as const)(
    "applies %s tone tokens and size metrics",
    async (tone, expectedBg, expectedKicker, sizePx) => {
      const { getByTestId, getByText } = await render(
        <ResultHero
          icon={<View testID="hero-icon" />}
          kicker="STATUS"
          title="Titel"
          tone={tone}
          size={tone === "saffron" ? "sm" : "md"}
        />
      );

      const badgeStyle = StyleSheet.flatten(
        getByTestId("hero-icon", { includeHiddenElements: true }).parent?.props.style
      ) as {
        backgroundColor?: string;
        width?: number;
        borderWidth?: number;
      };
      const kickerStyle = StyleSheet.flatten(getByText("STATUS").props.style) as { color?: string };

      expect(badgeStyle.backgroundColor).toBe(expectedBg);
      expect(badgeStyle.width).toBe(sizePx);
      expect(badgeStyle.borderWidth).toBeUndefined();
      expect(kickerStyle.color).toBe(expectedKicker);
    }
  );
});
