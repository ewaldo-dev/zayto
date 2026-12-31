import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { render } from "@testing-library/react-native";
import type { LucideIcon } from "lucide-react-native";
import { ReviewStatusCard } from "../../../src/features/review/components/ReviewStatusCard";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const StatusIcon = ((props: { size: number; color: string }) => (
  <View testID="status-icon" {...props} />
)) as unknown as LucideIcon;

// The hero badge is decorative and hidden from screen readers.
const HIDDEN = { includeHiddenElements: true };

describe("ReviewStatusCard", () => {
  const theme = buildSuryoyeTheme("light");

  beforeEach(() => {
    useAppStore.setState({ themeMode: "light" });
  });

  test("sizes padding, icon circle and icon for the regular and compact layout", async () => {
    const card = (compact: boolean) => (
      <ReviewStatusCard
        testID="status-card"
        Icon={StatusIcon}
        title="Titel"
        body="Uitleg"
        compact={compact}
      >
        <Text>Actie</Text>
      </ReviewStatusCard>
    );
    const { getByTestId, getByText, rerender } = await render(card(false));
    const circle = () => StyleSheet.flatten(getByTestId("status-icon", HIDDEN).parent?.props.style);

    expect(StyleSheet.flatten(getByTestId("status-card").props.style).padding).toBe(20);
    expect(circle()).toMatchObject({ width: 60, height: 60 });
    expect(getByTestId("status-icon", HIDDEN).props.size).toBe(30);
    expect(StyleSheet.flatten(getByText("Titel").props.style).fontSize).toBe(18);
    expect(getByText("Titel").props.accessibilityRole).toBe("header");
    expect(getByText("Actie")).toBeTruthy();

    await rerender(card(true));

    expect(StyleSheet.flatten(getByTestId("status-card").props.style).padding).toBe(16);
    expect(circle()).toMatchObject({ width: 60, height: 60 });
    expect(getByTestId("status-icon", HIDDEN).props.size).toBe(26);
    expect(StyleSheet.flatten(getByText("Titel").props.style).fontSize).toBe(18);
  });

  test.each([
    ["primary", theme.primarySoft, theme.primaryText],
    ["olive", theme.oliveSoft, theme.oliveText],
  ] as const)("colors the icon circle and icon for the %s tone", async (tone, soft, ink) => {
    const { getByTestId } = await render(
      <ReviewStatusCard Icon={StatusIcon} tone={tone} title="Titel" body="Uitleg">
        <Text>Actie</Text>
      </ReviewStatusCard>
    );

    const icon = getByTestId("status-icon", HIDDEN);
    expect(icon.props.color).toBe(ink);
    expect(StyleSheet.flatten(icon.parent?.props.style).backgroundColor).toBe(soft);
  });
});
