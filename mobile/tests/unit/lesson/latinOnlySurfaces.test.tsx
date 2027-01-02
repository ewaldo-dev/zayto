import React from "react";
import { render } from "@testing-library/react-native";
import { SentenceWordBuilder } from "../../../src/components/exercises/SentenceWordBuilder";
import { SpeakShadowStep } from "../../../src/components/exercises/SpeakShadowStep";
import { LessonIntroCard } from "../../../src/features/lesson/components/LessonIntroCard";
import { WordQuizStimulus } from "../../../src/features/quiz/components/WordQuizStimulus";
import { useAppStore } from "../../../src/store/useAppStore";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

jest.mock("../../../src/components/audio/AudioPlaybackControls", () => ({
  BoundAudioPlaybackControls: () => null,
}));
jest.mock("../../../src/components/exercises/ShadowSpeakStage", () => ({
  ShadowSpeakStage: ({ renderStimulusHeader, renderQuietHeader }: any) => [
    renderStimulusHeader({ hasRecording: false }),
    renderStimulusHeader({ hasRecording: true }),
    renderQuietHeader(),
  ],
}));

const [word] = SAMPLE_WORDS;
const noop = jest.fn();
const CHIP = { id: "c1", serto: word.suraytSerto, latin: word.suraytLat };

const SURFACES = {
  "word card": (latinOnly: boolean) => (
    <LessonIntroCard word={word} showLatin={false} latinOnly={latinOnly} onPlayAudio={noop} />
  ),
  "meaning question": (latinOnly: boolean) => (
    <WordQuizStimulus
      mode="surayt_to_nl"
      scriptContext="follow_preference"
      word={word}
      repetitions={5}
      latinOnly={latinOnly}
    />
  ),
  "speaking step": (latinOnly: boolean) => (
    <SpeakShadowStep word={word} latinOnly={latinOnly} onCheckAnswered={noop} onComplete={noop} />
  ),
  "sentence builder": (latinOnly: boolean) => (
    <SentenceWordBuilder
      sentence={{ id: "s", translationNl: "Hallo", audioUrl: null } as never}
      payload={{ targetChunks: [CHIP], bankChips: [CHIP] } as never}
      picked={[CHIP as never]}
      latinOnly={latinOnly}
      disabled={false}
      onPlayHintAudio={noop}
      onPickChip={noop}
      onRemoveChip={noop}
      onBackspace={noop}
    />
  ),
};

describe.each(Object.entries(SURFACES))("%s", (_name, draw) => {
  it.each(["dual", "serto_only"] as const)(
    "has no Serto when it is latinOnly, in %s",
    async (m) => {
      useAppStore.setState({ scriptMode: m });
      const closed = JSON.stringify((await render(draw(true))).toJSON());
      expect(closed).not.toMatch(/[\u0710-\u072f]/);
      expect(closed).toContain(word.suraytLat);
      const open = JSON.stringify((await render(draw(false))).toJSON());
      expect(open).toMatch(/[\u0710-\u072f]/);
    }
  );
});
