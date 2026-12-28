import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { render } from "@testing-library/react-native";
import { OptionSheetSection, SectionHeader } from "@suryoye-ui";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

describe("SectionHeader", () => {
  const theme = buildSuryoyeTheme("light");

  test("renders title variant by default with header role and textPrimary color", async () => {
    const { getByRole } = await render(<SectionHeader title="Hoofdstukken" />);

    const header = getByRole("header");
    expect(header.props.children).toBe("Hoofdstukken");
    expect(StyleSheet.flatten(header.props.style)).toMatchObject({
      fontSize: 13,
      lineHeight: 18,
      color: theme.textPrimary,
      flexShrink: 1,
    });
  });

  test("renders kicker variant with uppercase transform and textMuted color", async () => {
    const { getByRole } = await render(
      <SectionHeader
        variant="kicker"
        title="Verbindingsvormen"
        subtitle="Tik op een vorm voor uitleg"
        icon={<View testID="hdr-icon" />}
        right={<Text>RTL</Text>}
        style={{ marginBottom: 8 }}
      />
    );

    const header = getByRole("header");
    expect(StyleSheet.flatten(header.props.style)).toMatchObject({
      fontSize: 11,
      lineHeight: 15,
      letterSpacing: 0.8,
      textTransform: "uppercase",
      color: theme.textMuted,
    });
  });

  test("renders icon, subtitle, and right slot without squeezing icon", async () => {
    const { getByTestId, getByText } = await render(
      <SectionHeader
        title="Zeer lange Nederlandse sectietitel voor smalle schermen"
        subtitle="Aanvullende uitleg"
        icon={<View testID="hdr-icon" />}
        right={<Text testID="hdr-right">Actie</Text>}
      />
    );

    const iconSlot = getByTestId("hdr-icon").parent;
    expect(StyleSheet.flatten(iconSlot?.props.style)).toMatchObject({ flexShrink: 0 });
    expect(getByText("Aanvullende uitleg")).toBeTruthy();
    expect(getByTestId("hdr-right")).toBeTruthy();
  });

  test("OptionSheetSection composes SectionHeader when label is provided and supports hint-only", async () => {
    const { getByRole, getByText, rerender, queryByRole } = await render(
      <OptionSheetSection label="GELUID" hint="Korte uitleg">
        <Text>Optie A</Text>
      </OptionSheetSection>
    );

    const header = getByRole("header");
    expect(header.props.children).toBe("GELUID");
    expect(getByText("Korte uitleg")).toBeTruthy();

    await rerender(
      <OptionSheetSection hint="Alleen uitleg">
        <Text>Optie B</Text>
      </OptionSheetSection>
    );

    expect(queryByRole("header")).toBeNull();
    expect(getByText("Alleen uitleg")).toBeTruthy();
  });
});
