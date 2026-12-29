import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import type { StoryWordGloss } from "../../../src/core/db/repositories";
import { suraytAudio } from "../../../src/engine/audio";
import { StoryWordGlossModal } from "../../../src/features/chapter-story/components/StoryWordGlossModal";
import { padSertoText } from "../../../src/theme/typography";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPreview: jest.fn(async () => true) },
}));

const GLOSS: StoryWordGloss = {
  wordId: "w1",
  suraytLat: "bayto",
  suraytSerto: "ܒܰܝܬܳܐ (ܒܳܬܶܐ)",
  suraytSertoUnvocalized: "ܒܝܬܐ",
  translationNl: "huis",
  partOfSpeech: "noun",
  audioUrl: "https://example.com/bayto.mp3",
  audioAltUrl: "https://example.com/bayto-alt.mp3",
  lessonId: null,
  priorityTier: 1,
};

function renderModal(gloss: StoryWordGloss) {
  return render(
    <StoryWordGlossModal
      modalState={{
        sentenceId: "s1",
        selectedGloss: gloss,
        sentenceGlosses: [],
        sentenceTranslationNl: "",
      }}
      onClose={jest.fn()}
    />
  );
}

describe("StoryWordGlossModal single word", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("strips Serto annotations and plays audio with its fallback URL", async () => {
    const { getByText, getByLabelText, queryByText } = await renderModal(GLOSS);

    expect(getByText(padSertoText("ܒܰܝܬܳܐ"))).toBeTruthy();
    expect(queryByText(/\(/)).toBeNull();

    await fireEvent.press(getByLabelText("Beluister bayto"));

    expect(suraytAudio.playPreview).toHaveBeenCalledWith(
      "story_gloss_w1",
      GLOSS.audioUrl,
      1.0,
      GLOSS.audioAltUrl
    );
  });

  test("offers audio for a fallback-only word and none without any URL", async () => {
    const altOnly = await renderModal({ ...GLOSS, audioUrl: null });
    expect(altOnly.getByText("Beluister")).toBeTruthy();
    await altOnly.unmount();

    const silent = await renderModal({ ...GLOSS, audioUrl: null, audioAltUrl: null });
    expect(silent.queryByText("Beluister")).toBeNull();
  });
});
