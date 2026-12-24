import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SertoTileBuilder } from "../../../src/components/exercises/SertoTileBuilder";
import { buildSertoTileChunks } from "../../../src/engine/suraytLinguistics";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

jest.mock("lucide-react-native", () => ({
  Delete: () => null,
  Volume2: () => null,
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
  },
}));

describe("SertoTileBuilder", () => {
  const targetWord = {
    ...SAMPLE_WORDS[0],
    id: "w_tile_test",
    suraytLat: "bayto",
    suraytSerto: "ܒܰܝܬܐ",
    translationNl: "huis",
    audioUrl: null,
  };

  test("renders assembly bar, slots row, and tiles grid in RTL row-reverse order", async () => {
    const { getByTestId } = await render(
      <SertoTileBuilder word={targetWord} disabled={false} onSubmit={jest.fn()} />
    );

    expect(StyleSheet.flatten(getByTestId("serto-assembly-bar").props.style).flexDirection).toBe(
      "row-reverse"
    );
    expect(StyleSheet.flatten(getByTestId("serto-slots-row").props.style).flexDirection).toBe(
      "row-reverse"
    );
    expect(StyleSheet.flatten(getByTestId("serto-tiles-grid").props.style).flexDirection).toBe(
      "row-reverse"
    );
  });

  test("supports backspace removal and evaluates chunks picked in logical order as correct", async () => {
    const chunks = buildSertoTileChunks(targetWord.suraytSerto);
    const onSubmit = jest.fn();

    const { getByTestId, getByLabelText, getByText } = await render(
      <SertoTileBuilder word={targetWord} disabled={false} onSubmit={onSubmit} />
    );

    const grid = getByTestId("serto-tiles-grid");
    const tileButtons = (Array.isArray(grid.children) ? grid.children : []).filter(
      (child): child is Exclude<typeof child, string> => typeof child !== "string"
    );
    const findTileByDisplay = (display: string) =>
      tileButtons.find((child) => {
        const textNode = child.children?.[0];
        if (!textNode || typeof textNode === "string") return false;
        const raw = textNode.children?.[0];
        return typeof raw === "string" && raw.trim() === display.trim();
      });

    // Pick first chunk, then remove it via backspace
    const firstTile = findTileByDisplay(chunks[0].display);
    expect(firstTile).toBeTruthy();
    await fireEvent.press(firstTile!);
    expect(getByText(`1/${chunks.length}`)).toBeTruthy();

    const backspace = getByLabelText("Laatste tegel verwijderen");
    await fireEvent.press(backspace);
    expect(getByText(`0/${chunks.length}`)).toBeTruthy();

    // Pick all chunks in logical order and submit
    for (const chunk of chunks) {
      const tile = findTileByDisplay(chunk.display);
      expect(tile).toBeTruthy();
      await fireEvent.press(tile!);
    }
    await fireEvent.press(getByText("Controleer"));
    expect(onSubmit).toHaveBeenCalledWith(true);
  });
});
