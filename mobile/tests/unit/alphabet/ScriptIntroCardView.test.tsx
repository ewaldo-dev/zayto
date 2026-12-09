import { fireEvent, render } from "@testing-library/react-native";
import { ScriptIntroCardView } from "../../../src/features/alphabet/components/ScriptIntroCardView";
import { ScriptIntroCard } from "../../../src/features/alphabet/engine/scriptCurriculum";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  MoveLeft: () => null,
  Volume2: () => null,
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
  },
}));

const BET_JOINING_CARD: ScriptIntroCard = {
  id: "alpha_02_b",
  orderSyriac: 2,
  sertoMain: "ܒ",
  titleNl: "Bet",
  soundDisplay: "b",
  acrophonicParts: { highlight: "B", rest: "et" },
  joiningType: "dual",
  forms: {
    isolated: "ܒ",
    initial: "ܒ‍",
    medial: "‍ܒ‍",
    final: "‍ܒ",
  },
  audioUrl: "https://example.com/bet.mp3",
  audioAltUrl: null,
  audioLabelNl: null,
  visualShapeCueNl: null,
  phoneticMirrorNl: null,
  contrastHint: null,
  focusReminderNl: null,
};

describe("ScriptIntroCardView (Lesson 4 dynamic joining podium)", () => {
  test("starts on Los without Basis anchor and omits duplicate VORM box", async () => {
    const { getByText, queryByText } = await render(
      <ScriptIntroCardView
        card={BET_JOINING_CARD}
        joiningIndex={0}
        visitedJoiningIndices={[0]}
        onSelectJoiningIndex={jest.fn()}
      />
    );

    expect(getByText("Losse vorm")).toBeTruthy();
    expect(getByText("Alleenstaande basisvorm")).toBeTruthy();
    expect(queryByText("Basis")).toBeNull();
    expect(queryByText("VORM")).toBeNull();
  });

  test("morphs central glyph on Begin, keeps unbroken HarfBuzz context word, and resets via Basis", async () => {
    const onSelectJoiningIndex = jest.fn();
    const { getByText, getAllByText } = await render(
      <ScriptIntroCardView
        card={BET_JOINING_CARD}
        joiningIndex={1}
        visitedJoiningIndices={[0, 1]}
        onSelectJoiningIndex={onSelectJoiningIndex}
      />
    );

    expect(getByText("Beginvorm")).toBeTruthy();
    expect(getByText("Verbindt naar links")).toBeTruthy();
    expect(getByText("IN WOORD")).toBeTruthy();
    expect(getByText("Basis")).toBeTruthy();

    // Unbroken HarfBuzz context string (padded with thin space \u2009)
    const contextWord = getByText("\u2009ܒܡ\u2009");
    expect(typeof contextWord.props.children).toBe("string");

    // Sound reading guide displays target sound 'b' alongside neighbor sound 'm'
    expect(getAllByText("b").length).toBeGreaterThanOrEqual(2);
    expect(getByText("m")).toBeTruthy();

    await fireEvent.press(getByText("Basis"));
    expect(onSelectJoiningIndex).toHaveBeenCalledWith(0);
  });

  test("renders exampleWord Serto text as an unbroken string even when highlightSerto is set", async () => {
    const variantCard: ScriptIntroCard = {
      id: "alpha_03_v",
      orderSyriac: 3,
      sertoMain: "ܒ݂",
      titleNl: "Bet (zacht: v)",
      soundDisplay: "v",
      acrophonicParts: null,
      audioUrl: null,
      audioAltUrl: null,
      audioLabelNl: null,
      visualShapeCueNl: null,
      phoneticMirrorNl: "Zachte 'v' zoals in 'vaas'",
      contrastHint: null,
      focusReminderNl: null,
      exampleWord: {
        serto: "ܒ݂ܝܠܐ",
        highlightSerto: "ܒ݂",
        latin: "villa",
        translationNl: "villa",
        audioUrl: null,
        audioAltUrl: null,
      },
    };

    const { getByText } = await render(<ScriptIntroCardView card={variantCard} />);
    const wordNode = getByText("\u2009ܒ݂ܝܠܐ\u2009");
    expect(typeof wordNode.props.children).toBe("string");
  });
});
