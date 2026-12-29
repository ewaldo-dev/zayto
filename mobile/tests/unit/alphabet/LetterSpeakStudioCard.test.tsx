import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import type { AlphabetLetterItem } from "../../../src/core/db/repositories";
import { LetterSpeakStudioCard } from "../../../src/features/alphabet/components/LetterSpeakStudioCard";

jest.mock("../../../src/core/db/repositories", () => ({
  wordRepository: { getByIds: jest.fn(() => []) },
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));
jest.mock("../../../src/components/exercises/ShadowRecorderControl", () => ({
  ShadowRecorderControl: () => null,
}));

const makeLetter = (id: string, orderSyriac: number, sertoIsolated: string) =>
  ({
    id,
    orderSyriac,
    nameLat: id,
    latinChar: id,
    sertoIsolated,
    examples: [],
    audioKind: "letter_name",
    audioUrl: "https://example.com/a.mp3",
    audioAltUrl: null,
  }) as unknown as AlphabetLetterItem;

const letter = makeLetter("teth", 9, "ܛ");
const twin = makeLetter("taw", 22, "ܬ");
const contrastTwin = {
  twinOrder: 22,
  twinSerto: "ܬ",
  twinNameNl: "Taw",
  twinSound: "t",
  tipNl: "Tip",
};

describe("LetterSpeakStudioCard", () => {
  test("C7: the footer jumps to the contrast twin", async () => {
    const onSelectLetter = jest.fn();
    const { getByText } = await render(
      <LetterSpeakStudioCard
        letter={letter}
        allLetters={[letter, twin]}
        contrastTwin={contrastTwin}
        onSelectLetter={onSelectLetter}
      />
    );
    await fireEvent.press(getByText("Zelf uitspreken en vergelijken"));
    await fireEvent.press(getByText("Vergelijk met Taw"));
    expect(onSelectLetter.mock.calls).toEqual([[twin]]);
  });

  test("C7: there is no jump button without a twin", async () => {
    const { getByText, queryByText } = await render(
      <LetterSpeakStudioCard
        letter={letter}
        allLetters={[letter, twin]}
        contrastTwin={null}
        onSelectLetter={jest.fn()}
      />
    );
    await fireEvent.press(getByText("Zelf uitspreken en vergelijken"));
    expect(queryByText(/Vergelijk met/)).toBeNull();
  });
});
