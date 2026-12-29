import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import type { ExerciseRowItem, ReadingScriptMode } from "../../../src/core/db/repositories";
import { ExerciseAnswerBlock } from "../../../src/features/reading/components/ExerciseAnswerBlock";
import { hasExerciseAnswer } from "../../../src/features/reading/model/readingExerciseModel";

const base: ExerciseRowItem = { cells: ["prompt"], audioCandidates: [] };

const fieldRow: ExerciseRowItem = {
  ...base,
  answerFields: [{ labelNl: "Meervoud", latin: "bote", serto: "ܒܬܐ", noteNl: "vr." }],
  answerNl: "de huizen",
};

describe("ExerciseAnswerBlock", () => {
  test("A1: shows title, label, both scripts, note and Dutch answer", async () => {
    const { getByText } = await render(
      <ExerciseAnswerBlock row={fieldRow} scriptMode="both" showAllNl />
    );

    for (const text of ["Antwoord", "Meervoud:", "bote", "ܒܬܐ", "(vr.)", "de huizen"]) {
      expect(getByText(text)).toBeTruthy();
    }
  });

  test.each([
    ["latin", "bote", "ܒܬܐ"],
    ["serto", "ܒܬܐ", "bote"],
  ] as const)("A2: %s mode shows only that script", async (scriptMode, shown, hidden) => {
    const { getByText, queryByText } = await render(
      <ExerciseAnswerBlock row={fieldRow} scriptMode={scriptMode} showAllNl />
    );

    expect(getByText(shown)).toBeTruthy();
    expect(queryByText(hidden)).toBeNull();
  });

  test("A3: hides field notes but keeps the Dutch answer without showAllNl", async () => {
    const { getByText, queryByText } = await render(
      <ExerciseAnswerBlock row={fieldRow} scriptMode="both" showAllNl={false} />
    );

    expect(queryByText("(vr.)")).toBeNull();
    expect(getByText("de huizen")).toBeTruthy();
  });

  test("A4: keeps bracketed verb stems and alternative answers in Serto", async () => {
    const stem = "ܫܪܝ (II)";
    const alternative = "ܐܚ (ܠܐ ܗܘܷܢ) ܦܫܝܛܐ";
    const { getByText } = await render(
      <ExerciseAnswerBlock
        row={{ ...base, answerFields: [{ labelNl: "Stam", serto: stem }] }}
        scriptMode="both"
        showAllNl
      />
    );
    expect(getByText(stem)).toBeTruthy();

    const plain = await render(
      <ExerciseAnswerBlock
        row={{ ...base, answerSerto: alternative }}
        scriptMode="both"
        showAllNl
      />
    );
    expect(plain.getByText(alternative)).toBeTruthy();
  });

  test("A5: renders Serto padded with the ADR-004 text settings", async () => {
    const { getByText } = await render(
      <ExerciseAnswerBlock row={fieldRow} scriptMode="both" showAllNl />
    );
    const node = getByText("ܒܬܐ");
    const style = StyleSheet.flatten(node.props.style);

    expect(node.props.children).toBe("\u2009ܒܬܐ\u2009");
    expect(style).toMatchObject({
      fontFamily: "NotoSansSyriacWestern-Regular",
      includeFontPadding: true,
      writingDirection: "rtl",
    });
    expect(style.lineHeight).toBeGreaterThanOrEqual((style.fontSize as number) * 1.55);
    expect(style.overflow).toBeUndefined();
  });

  test("A6: the example variant has no title", async () => {
    const { queryByText, getByText } = await render(
      <ExerciseAnswerBlock row={fieldRow} scriptMode="both" showAllNl variant="example" />
    );

    expect(queryByText("Antwoord")).toBeNull();
    expect(getByText("bote")).toBeTruthy();
  });

  test("A7: shows the plain answer only when there are no answer fields", async () => {
    const plain = await render(
      <ExerciseAnswerBlock
        row={{ ...base, answerLat: "bayto", answerSerto: "ܒܝܬܐ" }}
        scriptMode="both"
        showAllNl
      />
    );
    expect(plain.getByText("bayto")).toBeTruthy();
    expect(plain.getByText("ܒܝܬܐ")).toBeTruthy();

    const withFields = await render(
      <ExerciseAnswerBlock row={{ ...fieldRow, answerLat: "bayto" }} scriptMode="both" showAllNl />
    );
    expect(withFields.queryByText("bayto")).toBeNull();
  });

  test.each<[string, ExerciseRowItem, ReadingScriptMode, boolean]>([
    ["no answer at all", base, "both", true],
    ["only Latin in serto mode", { ...base, answerLat: "bayto" }, "serto", true],
    ["only Serto in latin mode", { ...base, answerSerto: "ܒܝܬܐ" }, "latin", true],
    [
      "a field with only a hidden note",
      { ...base, answerFields: [{ labelNl: "Stam", noteNl: "vr." }] },
      "both",
      false,
    ],
  ])("A8: renders nothing for %s", async (_label, row, scriptMode, showAllNl) => {
    const { queryByTestId } = await render(
      <ExerciseAnswerBlock row={row} scriptMode={scriptMode} showAllNl={showAllNl} />
    );

    expect(queryByTestId("exercise-answer-block")).toBeNull();
    expect(hasExerciseAnswer(row, scriptMode, showAllNl)).toBe(false);
  });

  test("drops a field that has nothing to show in the active script", async () => {
    const { queryByText, getByText } = await render(
      <ExerciseAnswerBlock
        row={{
          ...base,
          answerFields: [
            { labelNl: "Enkelvoud", latin: "bayto" },
            { labelNl: "Meervoud", serto: "ܒܬܐ" },
          ],
        }}
        scriptMode="latin"
        showAllNl
      />
    );

    expect(getByText("Enkelvoud:")).toBeTruthy();
    expect(queryByText("Meervoud:")).toBeNull();
  });
});
