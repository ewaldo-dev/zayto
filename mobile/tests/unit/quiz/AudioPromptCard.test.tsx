import React from "react";
import { act, render, fireEvent } from "@testing-library/react-native";
import { suraytAudio } from "../../../src/engine/audio";
import { AudioPromptCard } from "../../../src/features/quiz/components/AudioPromptCard";

jest.mock("../../../src/engine/audioSourceResolver", () => ({
  ...jest.requireActual("../../../src/engine/audioSourceResolver"),
  resolveAudioSourceUri: jest.fn(() => new Promise(() => {})),
}));

describe("AudioPromptCard", () => {
  it("shows playback feedback for the exam clip", async () => {
    const { getByLabelText, getByText } = await render(
      <AudioPromptCard examMode itemId="exam_word" onPlayNormal={jest.fn()} />
    );
    expect(getByText("Tik om opnieuw te beluisteren")).toBeTruthy();

    await act(async () => {
      void suraytAudio.playPronunciation("exam_word", "https://textbook.surayt.com/a.mp3");
    });
    expect(getByLabelText("Beluister uitspraak").props.accessibilityState.busy).toBe(true);
    await act(async () => suraytAudio.stop());
  });

  it("invokes onPlayNormal when pressed in exam mode", async () => {
    const onPlayNormal = jest.fn();
    const { getByRole } = await render(<AudioPromptCard examMode onPlayNormal={onPlayNormal} />);
    await fireEvent.press(getByRole("button"));
    expect(onPlayNormal).toHaveBeenCalledTimes(1);
  });

  it("never offers the slow control in exam mode", async () => {
    const { queryByLabelText } = await render(
      <AudioPromptCard examMode onPlayNormal={jest.fn()} onPlaySlow={jest.fn()} />
    );

    expect(queryByLabelText("Langzaam afspelen (0.75x)")).toBeNull();
  });

  it("offers both speeds outside exam mode", async () => {
    const onPlayNormal = jest.fn();
    const onPlaySlow = jest.fn();
    const { getByLabelText } = await render(
      <AudioPromptCard onPlayNormal={onPlayNormal} onPlaySlow={onPlaySlow} />
    );

    await fireEvent.press(getByLabelText("Beluister uitspraak"));
    await fireEvent.press(getByLabelText("Langzaam afspelen (0.75x)"));
    expect(onPlayNormal).toHaveBeenCalledTimes(1);
    expect(onPlaySlow).toHaveBeenCalledTimes(1);
  });
});
