import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { suraytAudio } from "../../../src/engine/audio";
import { buildLessonSteps } from "../../../src/engine/lessonStepSequencer";
import { LessonIntroCard } from "../../../src/features/lesson/components/LessonIntroCard";
import { playLessonStepAudio } from "../../../src/features/lesson/hooks/useLessonStepEffects";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

const silent = { ...SAMPLE_WORDS[0]!, audioUrl: null, audioAltUrl: null };
const SENTENCE = {
  id: "s_1",
  suraytLat: "Ox, ḥoyën as Suryoye.",
  translationNl: "Hoera, lang leven de Arameeërs!",
  audioUrl: "https://example.test/s.mp3",
  audioAltUrl: null,
};

beforeEach(() => jest.restoreAllMocks());

it("shows no sound button on the card of a word without a recording", async () => {
  const screen = await render(<LessonIntroCard word={silent} showLatin onPlayAudio={jest.fn()} />);
  expect(screen.queryByLabelText("Beluister uitspraak")).toBeNull();
  expect(screen.queryByText(/opname/)).toBeNull();
});

it("lets the learner hear the word in a sentence", async () => {
  const play = jest.spyOn(suraytAudio, "togglePronunciation").mockResolvedValue(true);
  const screen = await render(
    <LessonIntroCard
      word={{ ...silent, suraytLat: "Suryoye" }}
      sentence={SENTENCE as never}
      showLatin
      onPlayAudio={jest.fn()}
    />
  );
  screen.getByText("Hoor Suryoye in deze zin");
  screen.getByText(SENTENCE.translationNl);
  await fireEvent.press(screen.getByLabelText("Hoor Suryoye in deze zin"));
  expect(play).toHaveBeenCalledWith("s_1", SENTENCE.audioUrl, 1.0, null);
});

it("never tries to play a word without a recording", () => {
  const play = jest.spyOn(suraytAudio, "playPronunciation").mockResolvedValue(true);
  playLessonStepAudio({ type: "intro", word: silent } as never);
  expect(play).not.toHaveBeenCalled();
});

it("gives the listening question of a round to a word with a recording", () => {
  const words = SAMPLE_WORDS.slice(0, 4).map((word, idx) =>
    idx === 2 ? { ...word, audioUrl: "https://example.test/w.mp3" } : { ...word, audioUrl: null }
  );
  for (let run = 0; run < 12; run += 1) {
    const listening = buildLessonSteps(words, words).filter((s) => s.type === "audio_only");
    expect(listening.map((s) => "word" in s && s.word?.id)).toEqual([words[2]!.id]);
  }
});
