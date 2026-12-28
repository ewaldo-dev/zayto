import { fireEvent, render } from "@testing-library/react-native";
import { AlphabetLetterItem } from "../../../src/core/db/repositories";
import { LetterCard } from "../../../src/features/alphabet/components/LetterCard";

const mockUseAudioItemPlaybackStatus = jest.fn(() => "idle");

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioItemPlaybackStatus: () => mockUseAudioItemPlaybackStatus(),
}));

function makeLetter(overrides: Partial<AlphabetLetterItem>): AlphabetLetterItem {
  return {
    id: "alpha_02_b",
    orderSyriac: 2,
    orderLatin: 2,
    nameLat: "Beṯ",
    latinChar: "b",
    latinUpper: "B",
    phoneticValue: "b",
    sertoIsolated: "ܒ",
    sertoInitial: "ܒـ",
    sertoMedial: "ـܒـ",
    sertoFinal: "ـܒ",
    joiningType: "dual",
    exampleInitialSerto: "",
    exampleMedialSerto: "",
    exampleFinalSerto: "",
    isBegadkefat: true,
    begadkefatExamples: [],
    pronunciationNoteNl: "",
    examples: [],
    audioUrl: "https://textbook.surayt.com/files/14210.mp3",
    audioAltUrl: null,
    audioVerified: true,
    audioKind: "letter_name",
    audioExampleLabel: "",
    ...overrides,
  };
}

describe("LetterCard", () => {
  beforeEach(() => {
    mockUseAudioItemPlaybackStatus.mockReturnValue("idle");
  });

  test("renders direct sound variants and symmetric '4 vormen' label without opaque '+1' badges", async () => {
    const bet = makeLetter({});
    const { getByText, queryByText } = await render(
      <LetterCard letter={bet} soundDisplay="b / v" audioTarget={null} onPress={jest.fn()} />
    );

    expect(getByText("b / v")).toBeTruthy();
    expect(getByText("Beṯ")).toBeTruthy();
    expect(getByText("4 vormen")).toBeTruthy();
    expect(queryByText("+1")).toBeNull();
    expect(queryByText("Rechts")).toBeNull();
  });

  test("renders symmetric '2 vormen' label for right-only letters", async () => {
    const dolad = makeLetter({
      id: "alpha_07_d",
      orderSyriac: 7,
      nameLat: "Dolaḏ",
      latinChar: "d",
      sertoIsolated: "ܕ",
      joiningType: "right_only",
    });
    const { getByText, queryByText } = await render(
      <LetterCard
        letter={dolad}
        soundDisplay="d / ḏ"
        audioTarget={null}
        isSaved
        onPress={jest.fn()}
      />
    );

    expect(getByText("d / ḏ")).toBeTruthy();
    expect(getByText("2 vormen")).toBeTruthy();
    expect(queryByText("Rechts")).toBeNull();
  });

  test("renders multi-variant Gomal sound label without numberOfLines truncation and applies cardWidth", async () => {
    const gomal = makeLetter({
      id: "alpha_04_g",
      orderSyriac: 4,
      nameLat: "Gomal",
      latinChar: "g",
      sertoIsolated: "ܓ",
      joiningType: "dual",
    });
    const { getByText, getByTestId } = await render(
      <LetterCard
        letter={gomal}
        soundDisplay="g / ġ / ǧ"
        audioTarget={null}
        cardWidth={138}
        onPress={jest.fn()}
      />
    );

    const soundNode = getByText("g / ġ / ǧ");
    expect(soundNode.props.numberOfLines).toBeUndefined();

    const cardNode = getByTestId("letter-card-alpha_04_g");
    expect(cardNode.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ width: 138 })])
    );
  });

  test("delegates audio playback when idle and blocks double-taps while loading", async () => {
    const bet = makeLetter({});
    const onPlayAudio = jest.fn();
    const audioTarget = {
      itemKey: "letter_bet",
      audioUrl: "https://textbook.surayt.com/files/14210.mp3",
      audioAltUrl: null,
      isExampleWord: false,
      exampleWordLat: null,
      buttonLabelNl: "Beluister",
      accessibilityLabelNl: "Beluister Beṯ",
    };

    const { getByLabelText, rerender } = await render(
      <LetterCard
        letter={bet}
        soundDisplay="b / v"
        audioTarget={audioTarget}
        onPlayAudio={onPlayAudio}
        onPress={jest.fn()}
      />
    );

    const idleBtn = getByLabelText("Beluister Beṯ");
    expect(idleBtn.props.accessibilityState).toMatchObject({ busy: false, disabled: false });
    await fireEvent.press(idleBtn);
    expect(onPlayAudio).toHaveBeenCalledWith(audioTarget);

    onPlayAudio.mockClear();
    mockUseAudioItemPlaybackStatus.mockReturnValue("loading");
    await rerender(
      <LetterCard
        letter={bet}
        soundDisplay="b / v"
        audioTarget={audioTarget}
        onPlayAudio={onPlayAudio}
        onPress={jest.fn()}
      />
    );

    const loadingBtn = getByLabelText("Beluister Beṯ");
    expect(loadingBtn.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await fireEvent.press(loadingBtn);
    expect(onPlayAudio).not.toHaveBeenCalled();
  });
});
