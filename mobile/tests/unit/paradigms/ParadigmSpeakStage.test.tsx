import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { ParadigmSpeakStage } from "../../../src/features/paradigms/components/ParadigmSpeakStage";
import type { ParadigmSpeakStep } from "../../../src/features/paradigms/model/paradigmLessonBuilder";

let mockHasRecording = false;
jest.mock("../../../src/components/exercises/ShadowSpeakStage", () => ({
  ShadowSpeakStage: ({ renderStimulusHeader }: any) =>
    renderStimulusHeader({ hasRecording: mockHasRecording, isRecording: false }),
}));

const step = {
  kind: "speak",
  stepKey: "speak",
  silentOptions: [],
  targetForm: {
    paradigmId: "par",
    person: "3sg_m",
    suraytLat: "cowad",
    suraytSerto: "ܥܳܘܰܕ",
    translationNl: "hij werkt",
    wordId: null,
    audioUrl: null,
    audioAltUrl: null,
  },
} as unknown as ParadigmSpeakStep;

test("keeps the same full-width card before and after recording", async () => {
  const draw = async (hasRecording: boolean) => {
    mockHasRecording = hasRecording;
    const view = await render(
      <ParadigmSpeakStage
        step={step}
        silentMode={false}
        scriptMode="dual"
        onCheckAnswered={jest.fn()}
        onComplete={jest.fn()}
      />
    );
    const { width } = StyleSheet.flatten(view.getByTestId("paradigm-speak-header").props.style);
    expect(width).toBe("100%");
    return JSON.stringify(view.toJSON());
  };
  expect(await draw(true)).toBe(await draw(false));
});

test("shows no Serto while the paradigm is not readable yet", async () => {
  const view = await render(
    <ParadigmSpeakStage
      step={step}
      silentMode={false}
      scriptMode="latin_only"
      onCheckAnswered={jest.fn()}
      onComplete={jest.fn()}
    />
  );
  expect(JSON.stringify(view.toJSON())).not.toMatch(/[\u0710-\u072f]/);
  expect(view.getByText("cowad")).toBeTruthy();
});
