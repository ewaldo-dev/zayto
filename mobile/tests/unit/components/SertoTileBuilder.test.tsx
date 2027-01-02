import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SertoTileBuilder } from "../../../src/components/exercises/SertoTileBuilder";
import { suraytAudio } from "../../../src/engine/audio";
import { buildSertoTileChunks } from "../../../src/engine/suraytLinguistics";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
    togglePronunciation: jest.fn(),
    subscribe: () => () => {},
    getPlaybackState: () => ({ activeItemId: null, status: "idle", errorItemId: null }),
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

  test("renders assembly bar in RTL row-reverse order", async () => {
    const { getByTestId } = await render(
      <SertoTileBuilder word={targetWord} disabled={false} onSubmit={jest.fn()} />
    );

    expect(StyleSheet.flatten(getByTestId("serto-assembly-bar").props.style).flexDirection).toBe(
      "row-reverse"
    );
  });

  test("supports backspace removal and evaluates chunks picked in logical order as correct", async () => {
    const chunks = buildSertoTileChunks(targetWord.suraytSerto);
    const onSubmit = jest.fn();

    const { getByTestId, getByLabelText, getByText } = await render(
      <SertoTileBuilder word={targetWord} disabled={false} onSubmit={onSubmit} />
    );

    // Pick first chunk, then remove it via backspace
    await fireEvent.press(getByTestId("serto-tile-0"));
    expect(getByText(`1/${chunks.length}`)).toBeTruthy();

    const backspace = getByLabelText("Laatste tegel verwijderen");
    await fireEvent.press(backspace);
    expect(getByText(`0/${chunks.length}`)).toBeTruthy();

    // Pick all chunks in logical order and submit
    for (let idx = 0; idx < chunks.length; idx++) {
      await fireEvent.press(getByTestId(`serto-tile-${idx}`));
    }
    await fireEvent.press(getByText("Controleer"));
    expect(onSubmit).toHaveBeenCalledWith(true, targetWord.suraytSerto);
  });

  test("shows an extra tile joined like a real one, but checks it without the joiner", async () => {
    const onSubmit = jest.fn();
    const { getByTestId, getByText } = await render(
      <SertoTileBuilder
        word={targetWord}
        disabled={false}
        onSubmit={onSubmit}
        extraDistractorTiles={["\u200Dܡ\u200D", "ܢ"]}
      />
    );
    const first = buildSertoTileChunks(targetWord.suraytSerto).length;
    await fireEvent.press(getByTestId(`serto-tile-${first}`));
    await fireEvent.press(getByTestId(`serto-tile-${first + 1}`));
    await fireEvent.press(getByText("Controleer"));
    expect(onSubmit).toHaveBeenCalledWith(false, "ܡܢ");
  });

  test("preserves distractors containing pipe characters", async () => {
    const chunks = buildSertoTileChunks(targetWord.suraytSerto);
    const { getByLabelText, getByTestId } = await render(
      <SertoTileBuilder
        word={targetWord}
        disabled={false}
        onSubmit={jest.fn()}
        extraDistractorTiles={["ܐ|ܒ"]}
      />
    );

    expect(getByTestId(`serto-tile-${chunks.length}`)).toBeTruthy();
    expect(getByLabelText("ܐ|ܒ")).toBeTruthy();
  });

  test("keeps backspace mounted with opacity 0 when empty and when disabled to prevent layout jumps", async () => {
    const { getByTestId, rerender } = await render(
      <SertoTileBuilder word={targetWord} disabled={false} onSubmit={jest.fn()} />
    );

    const emptyBackspace = getByTestId("serto-backspace-btn", { includeHiddenElements: true });
    expect(emptyBackspace.props.accessibilityState?.disabled).toBe(true);
    expect(StyleSheet.flatten(emptyBackspace.props.style).opacity).toBe(0);

    await fireEvent.press(getByTestId("serto-tile-0"));
    const activeBackspace = getByTestId("serto-backspace-btn");
    expect(activeBackspace.props.accessibilityState?.disabled).toBe(false);
    expect(StyleSheet.flatten(activeBackspace.props.style).opacity).toBe(1);

    await rerender(<SertoTileBuilder word={targetWord} disabled={true} onSubmit={jest.fn()} />);
    const disabledBackspace = getByTestId("serto-backspace-btn", { includeHiddenElements: true });
    expect(disabledBackspace.props.accessibilityState?.disabled).toBe(true);
    expect(StyleSheet.flatten(disabledBackspace.props.style).opacity).toBe(0);
  });

  test("toggles pronunciation with audioAltUrl and exposes accessible label", async () => {
    const wordWithAltAudio = {
      ...targetWord,
      audioUrl: null,
      audioAltUrl: "https://textbook.surayt.com/alt.mp3",
    };
    const { getByLabelText } = await render(
      <SertoTileBuilder word={wordWithAltAudio} disabled={false} onSubmit={jest.fn()} />
    );

    await fireEvent.press(getByLabelText("Beluister uitspraak"));
    expect(suraytAudio.togglePronunciation).toHaveBeenCalledWith(
      wordWithAltAudio.id,
      null,
      1.0,
      "https://textbook.surayt.com/alt.mp3"
    );
  });
});
