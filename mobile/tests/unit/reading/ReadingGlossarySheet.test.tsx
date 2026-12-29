import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import type { ReadingGlossaryItem } from "../../../src/core/db/repositories";
import { suraytAudio } from "../../../src/engine/audio";
import { ReadingGlossarySheet } from "../../../src/features/reading/components/ReadingGlossarySheet";
import { padSertoText } from "../../../src/theme/typography";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPreview: jest.fn(async () => true) },
}));

const ITEM: ReadingGlossaryItem = {
  num: 1,
  suraytLat: "bayto",
  suraytSerto: "ܒܰܝܬܳܐ (ܒܳܬܶܐ)",
  translationNl: "huis",
};

describe("ReadingGlossarySheet single word", () => {
  test("keeps Serto annotations, plays dictionary audio and returns to the list", async () => {
    const onSelectItem = jest.fn();
    const { getByText } = await render(
      <ReadingGlossarySheet
        visible
        storyId="story_1"
        glossary={[ITEM]}
        selectedItem={ITEM}
        activeParagraphNums={null}
        audioIndex={
          new Map([
            [
              "bayto",
              { wordId: "w1", audioUrl: "https://example.com/bayto.mp3", audioAltUrl: null },
            ],
          ])
        }
        onSelectItem={onSelectItem}
        onClose={jest.fn()}
      />
    );

    expect(getByText(padSertoText(ITEM.suraytSerto))).toBeTruthy();
    expect(getByText("huis")).toBeTruthy();

    await fireEvent.press(getByText("Beluister woorduitspraak (woordenboek)"));
    expect(suraytAudio.playPreview).toHaveBeenCalledWith(
      "story_1_gloss_1",
      "https://example.com/bayto.mp3",
      1.0,
      null
    );

    await fireEvent.press(getByText("Bekijk volledige woordenlijst (1)"));
    expect(onSelectItem).toHaveBeenCalledWith(null);
  });
});
