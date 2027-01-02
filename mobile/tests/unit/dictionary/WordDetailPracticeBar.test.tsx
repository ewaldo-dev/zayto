import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { speakingProgressRepository } from "../../../src/core/db/repositories";
import type { WordRow } from "../../../src/db/schema";
import { WordDetailPracticeBar } from "../../../src/features/dictionary/components/WordDetailPracticeBar";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockStates = new Map<string, { status: string; pinned: boolean }>();
const mockRead = (id: string) => mockStates.get(id) ?? { status: "unspoken", pinned: false };
const mockUnmount = jest.fn();

jest.mock("../../../src/core/db/repositories", () => ({
  speakingProgressRepository: {
    getItemState: jest.fn((id: string) => mockRead(id)),
    togglePinned: jest.fn((id: string) => {
      mockStates.set(id, { ...mockRead(id), pinned: !mockRead(id).pinned });
    }),
    recordOutcome: jest.fn((id: string, _kind: string, status: string) => {
      mockStates.set(id, { ...mockRead(id), status });
    }),
  },
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/components/exercises/ShadowRecorderControl", () => {
  const ReactActual = jest.requireActual("react");
  const { Text } = jest.requireActual("react-native");
  return {
    ShadowRecorderControl: (props: {
      prompt: { id: string };
      doneLabelNl: string;
      needsPracticeLabelNl: string;
      onComplete: () => void;
      onNeedsPractice?: () => void;
    }) => {
      ReactActual.useEffect(() => () => mockUnmount(), []);
      return ReactActual.createElement(
        ReactActual.Fragment,
        null,
        ReactActual.createElement(Text, { testID: "recorder" }, props.prompt.id),
        ReactActual.createElement(
          Text,
          { testID: "recorder-done", onPress: props.onComplete },
          props.doneLabelNl
        ),
        ReactActual.createElement(
          Text,
          { testID: "recorder-save", onPress: props.onNeedsPractice },
          props.needsPracticeLabelNl
        )
      );
    },
  };
});

const EXPAND = "Spreek zelf in en vergelijk";

const makeWord = (id: string, audioUrl: string | null = "https://example.com/a.mp3") =>
  ({ id, suraytLat: "bayto", audioUrl, audioAltUrl: null }) as unknown as WordRow;

const bar = (word: WordRow, hasSerto = true, onOpenWrite?: (word: WordRow) => void) => (
  <WordDetailPracticeBar
    key={word.id}
    word={word}
    latinDisplay="bayto"
    hasSerto={hasSerto}
    theme={buildSuryoyeTheme("light")}
    onOpenWrite={onOpenWrite}
  />
);

describe("WordDetailPracticeBar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStates.clear();
  });

  test.each([
    ["recorder-done", "Zeker", "confident", "Zeker"],
    ["recorder-save", "Bewaar", "needs_practice", "Oefenen"],
  ])(
    "C3: %s saves once, shows the new status and unmounts the drawer",
    async (testID, buttonLabel, outcome, statusLabel) => {
      const { getByLabelText, getByTestId, getByText, queryByTestId } = await render(
        bar(makeWord("w1"))
      );
      expect(getByText("Spreek in")).toBeTruthy();
      await fireEvent.press(getByLabelText(EXPAND));
      expect(getByText('Spreek "bayto" na')).toBeTruthy();
      expect(getByTestId(testID).props.children).toBe(buttonLabel);

      await fireEvent.press(getByTestId(testID));
      expect(jest.mocked(speakingProgressRepository.recordOutcome).mock.calls).toEqual([
        ["w1", "word", outcome],
      ]);
      expect(queryByTestId("recorder")).toBeNull();
      expect(mockUnmount).toHaveBeenCalledTimes(1);
      expect(getByText(statusLabel)).toBeTruthy();
    }
  );

  test("the pin button saves the pin and shows it as selected", async () => {
    const { getByLabelText } = await render(bar(makeWord("w1")));
    await fireEvent.press(getByLabelText("Pin voor uitspraak"));
    expect(speakingProgressRepository.togglePinned).toHaveBeenCalledTimes(1);
    expect(getByLabelText("Verwijder pin voor uitspraak").props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  test("C6: another word starts collapsed with its own status", async () => {
    mockStates.set("w2", { status: "confident", pinned: true });
    const { getByLabelText, getByTestId, getByText, queryByTestId, rerender } = await render(
      bar(makeWord("w1"))
    );
    await fireEvent.press(getByLabelText(EXPAND));
    expect(getByTestId("recorder").props.children).toBe("studio_word_w1");

    await rerender(bar(makeWord("w2")));
    expect(queryByTestId("recorder")).toBeNull();
    expect(mockUnmount).toHaveBeenCalledTimes(1);
    expect(getByText("Zeker")).toBeTruthy();
    expect(getByLabelText("Verwijder pin voor uitspraak")).toBeTruthy();
  });

  test("C6: renders nothing without audio and Serto, and only Schrijf without audio", async () => {
    const onOpenWrite = jest.fn();
    const silentWord = makeWord("w1", null);
    const { getByLabelText, queryByLabelText, rerender, toJSON } = await render(
      bar(silentWord, false, onOpenWrite)
    );
    expect(toJSON()).toBeNull();

    await rerender(bar(silentWord, true, onOpenWrite));
    expect(queryByLabelText(EXPAND)).toBeNull();
    await fireEvent.press(getByLabelText("Schrijf bayto"));
    expect(onOpenWrite).toHaveBeenCalledWith(silentWord);
  });

  test("supports unlinked silent paradigm targets without querying speakingProgressRepository", async () => {
    const onOpenWrite = jest.fn();
    const target = {
      id: null,
      suraytLat: "abëc",
      audioUrl: null,
      audioAltUrl: null,
    };
    const { getByLabelText, queryByLabelText } = await render(
      <WordDetailPracticeBar
        word={target}
        latinDisplay="abëc"
        hasSerto
        theme={buildSuryoyeTheme("light")}
        onOpenWrite={onOpenWrite}
      />
    );
    expect(speakingProgressRepository.getItemState).not.toHaveBeenCalled();
    expect(queryByLabelText(EXPAND)).toBeNull();
    await fireEvent.press(getByLabelText("Schrijf abëc"));
    expect(onOpenWrite).toHaveBeenCalledWith(target);
  });
});
