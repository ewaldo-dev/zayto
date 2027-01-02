import React from "react";
import { render } from "@testing-library/react-native";
import { ParadigmQuestionStage } from "../../../src/features/paradigms/components/ParadigmQuestionStage";
import type { ParadigmQuestionStep } from "../../../src/features/paradigms/model/paradigmLessonBuilder";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockPlay = jest.fn();
const mockStopOwned = jest.fn();
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: (...args: unknown[]) => mockPlay(...args),
    stopOwned: (...args: unknown[]) => mockStopOwned(...args),
  },
}));
jest.mock("../../../src/features/quiz/components/AudioPromptCard", () => ({
  AudioPromptCard: () => null,
}));

const makeStep = (stepKey: string, questionType: ParadigmQuestionStep["questionType"]) =>
  ({
    kind: "question",
    stepKey,
    questionType,
    skill: "recognition",
    options: [],
    targetForm: {
      paradigmId: "par",
      person: "3sg_m",
      suraytLat: "cowad",
      suraytSerto: "ܥܳܘܰܕ",
      translationNl: "hij werkt",
      wordId: "w_cowad",
      audioUrl: "cowad.mp3",
      audioAltUrl: null,
    },
  }) as unknown as ParadigmQuestionStep;

const stage = (step: ParadigmQuestionStep, silentMode = false, isAnswered = false) => (
  <ParadigmQuestionStage
    entry={{ paradigm: { nameNl: "werken" }, forms: [step.targetForm] } as never}
    step={step}
    feedback={isAnswered ? ({ isCorrect: true } as never) : null}
    scriptMode="dual"
    silentMode={silentMode}
    isKeyboardVisible={false}
    theme={buildSuryoyeTheme("light")}
    onSubmitAnswer={jest.fn()}
  />
);

beforeEach(() => jest.clearAllMocks());

test("plays a listening question once by itself, and the next one again", async () => {
  const first = makeStep("q1", "audio_recognize");
  const view = await render(stage(first));
  expect(mockPlay).toHaveBeenCalledTimes(1);
  expect(mockPlay).toHaveBeenCalledWith(
    "w_cowad",
    "cowad.mp3",
    1.0,
    null,
    expect.objectContaining({ haptic: false })
  );
  await view.rerender(stage(first, false, true));
  expect(mockPlay).toHaveBeenCalledTimes(1);

  await view.rerender(stage(makeStep("q2", "audio_recognize")));
  expect(mockPlay).toHaveBeenCalledTimes(2);
  expect(mockStopOwned).toHaveBeenCalledWith(mockPlay.mock.calls[0][4].ownerToken);
});

test("stays quiet in silent mode and for a question that is not about listening", async () => {
  await render(stage(makeStep("q1", "audio_recognize"), true));
  await render(stage(makeStep("q2", "surayt_to_nl")));
  expect(mockPlay).not.toHaveBeenCalled();
});

test("sound that comes on after the answer does not start the question again", async () => {
  const step = makeStep("q1", "audio_recognize");
  const view = await render(stage(step, true));
  await view.rerender(stage(step, true, true));
  await view.rerender(stage(step, false, true));
  expect(mockPlay).not.toHaveBeenCalled();
});

test("an answer given while the sound plays does not cut it off", async () => {
  const step = makeStep("q1", "audio_recognize");
  const view = await render(stage(step));
  await view.rerender(stage(step, false, true));
  expect(mockStopOwned).not.toHaveBeenCalled();
});
