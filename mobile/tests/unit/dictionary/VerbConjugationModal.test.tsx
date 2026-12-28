import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import type { VerbConjugationRow, WordRow } from "../../../src/db/schema";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";
import { VerbConjugationModal } from "../../../src/features/dictionary/components/VerbConjugationModal";

const mockUseAudioPlaybackState = jest.fn<AudioPlaybackSnapshot, []>();
const mockTogglePronunciation = jest.fn();

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => mockUseAudioPlaybackState(),
  useAudioItemPlaybackStatus: (itemId: string | null | undefined) => {
    const state = mockUseAudioPlaybackState();
    if (!itemId) return "idle";
    if (state.status === "error" && state.errorItemId === itemId) return "error";
    if (state.activeItemId !== itemId) return "idle";
    return state.status === "playing" || state.status === "loading" ? state.status : "idle";
  },
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: (...args: unknown[]) => mockTogglePronunciation(...args),
  },
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  ChevronDown: () => null,
  Square: () => null,
  Volume2: () => null,
  X: () => null,
}));

const MOCK_WORD = {
  id: "verb_ozal",
  suraytLat: "ozal",
  suraytSerto: "ܐܳܙܰܠ",
  translationNl: "gaan",
  audioUrl: "https://textbook.surayt.com/ozal.mp3",
  audioAltUrl: "https://textbook.surayt.com/ozal_alt.mp3",
} as unknown as WordRow;

const MOCK_CONJUGATIONS: VerbConjugationRow[] = [];

describe("VerbConjugationModal audio button", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  test("toggles pronunciation with word.id and updates loading/playing states", async () => {
    const { getByLabelText, rerender } = await render(
      <VerbConjugationModal word={MOCK_WORD} conjugations={MOCK_CONJUGATIONS} onClose={jest.fn()} />
    );

    await fireEvent.press(getByLabelText("Beluister werkwoord"));
    expect(mockTogglePronunciation).toHaveBeenCalledWith(
      "verb_ozal",
      "https://textbook.surayt.com/ozal.mp3",
      1.0,
      "https://textbook.surayt.com/ozal_alt.mp3"
    );

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "verb_ozal",
      status: "loading",
      errorItemId: null,
    });
    await rerender(
      <VerbConjugationModal word={MOCK_WORD} conjugations={MOCK_CONJUGATIONS} onClose={jest.fn()} />
    );

    const loadingBtn = getByLabelText("Beluister werkwoord");
    expect(loadingBtn.props.accessibilityState).toMatchObject({ disabled: true, busy: true });

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "verb_ozal",
      status: "playing",
      errorItemId: null,
    });
    await rerender(
      <VerbConjugationModal word={MOCK_WORD} conjugations={MOCK_CONJUGATIONS} onClose={jest.fn()} />
    );
    expect(getByLabelText("Stop audio")).toBeTruthy();

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "other_verb",
      status: "playing",
      errorItemId: null,
    });
    await rerender(
      <VerbConjugationModal word={MOCK_WORD} conjugations={MOCK_CONJUGATIONS} onClose={jest.fn()} />
    );
    expect(getByLabelText("Beluister werkwoord")).toBeTruthy();
  });

  test("renders tense headers via SectionHeader with header role and uppercase transform", async () => {
    const conjugations = [
      {
        id: 1,
        wordId: "verb_ozal",
        tense: "Tegenwoordig",
        person: "ik",
        suraytLat: "kōzanno",
        suraytSerto: "ܟܳܐܙܰܠܢܐ",
      },
      {
        id: 2,
        wordId: "verb_ozal",
        tense: "Verleden",
        person: "ik",
        suraytLat: "azino",
        suraytSerto: "ܐܰܙܝܢܐ",
      },
    ] as unknown as VerbConjugationRow[];

    const { getAllByRole, getByText } = await render(
      <VerbConjugationModal word={MOCK_WORD} conjugations={conjugations} onClose={jest.fn()} />
    );

    const headers = getAllByRole("header");
    expect(headers).toHaveLength(2);
    expect(getByText("Tegenwoordig").props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ textTransform: "uppercase" })])
    );
    expect(getByText("Verleden").props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ textTransform: "uppercase" })])
    );
  });
});
