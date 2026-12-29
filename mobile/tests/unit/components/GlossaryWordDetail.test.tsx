import React from "react";
import { StyleSheet, Text } from "react-native";
import { render } from "@testing-library/react-native";
import { GlossaryWordDetail } from "../../../src/components/glossary/GlossaryWordDetail";
import { padSertoText, SURAYT_FONTS } from "../../../src/theme/typography";

const SERTO = "ܒܰܝܬܳܐ";

describe("GlossaryWordDetail", () => {
  test("renders padded Serto with the ADR-004 text style", async () => {
    const { getByText } = await render(
      <GlossaryWordDetail serto={SERTO} latin="bayto" translationNl="huis" />
    );
    const style = StyleSheet.flatten(getByText(padSertoText(SERTO)).props.style);

    expect(style).toMatchObject({
      fontFamily: SURAYT_FONTS.sertoRegular,
      fontSize: 26,
      lineHeight: 42,
      includeFontPadding: true,
      writingDirection: "rtl",
      textAlign: "right",
    });
    expect(style.overflow).toBeUndefined();
    expect(getByText("bayto")).toBeTruthy();
    expect(getByText("huis")).toBeTruthy();
  });

  test("omits empty Serto and shows meta and children only when provided", async () => {
    const { queryByText, rerender } = await render(
      <GlossaryWordDetail serto="" latin="bayto" translationNl="huis" />
    );

    expect(queryByText(padSertoText(""))).toBeNull();
    expect(queryByText("zelfstandig naamwoord")).toBeNull();

    await rerender(
      <GlossaryWordDetail latin="bayto" translationNl="huis" meta="zelfstandig naamwoord">
        <Text>Actie</Text>
      </GlossaryWordDetail>
    );

    expect(queryByText("zelfstandig naamwoord")).toBeTruthy();
    expect(queryByText("Actie")).toBeTruthy();
  });
});
