import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { StruggleWordItem } from "../../../src/core/db/repositories";
import type { AudioPlaybackSnapshot } from "../../../src/engine/audio";
import { StruggleWordsCard } from "../../../src/features/stats/components/StruggleWordsCard";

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

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("lucide-react-native", () => ({
  Play: () => null,
  Square: () => null,
  Volume2: () => null,
}));

const ITEMS: StruggleWordItem[] = [
  {
    id: "w_one",
    suraytLat: "bayto",
    suraytSerto: "ܒܰܝܬܳܐ",
    translationNl: "huis",
    audioUrl: "https://textbook.surayt.com/bayto.mp3",
    audioAltUrl: null,
    lapses: 2,
    totalReviews: 4,
    totalCorrect: 2,
  } as unknown as StruggleWordItem,
  {
    id: "w_two",
    suraytLat: "slomo",
    suraytSerto: "ܫܠܳܡܳܐ",
    translationNl: "vrede",
    audioUrl: "https://textbook.surayt.com/slomo.mp3",
    audioAltUrl: "https://textbook.surayt.com/slomo_alt.mp3",
    lapses: 1,
    totalReviews: 3,
    totalCorrect: 2,
  } as unknown as StruggleWordItem,
];

describe("StruggleWordsCard audio buttons", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: null,
      status: "idle",
      errorItemId: null,
    });
  });

  test("toggles pronunciation with item.id and isolates playing/loading state per row", async () => {
    const { getByLabelText, rerender } = await render(
      <StruggleWordsCard struggleWords={ITEMS} onPracticeStruggles={jest.fn()} />
    );

    await fireEvent.press(getByLabelText("Beluister uitspraak van slomo"));
    expect(mockTogglePronunciation).toHaveBeenCalledWith(
      "w_two",
      "https://textbook.surayt.com/slomo.mp3",
      1.0,
      "https://textbook.surayt.com/slomo_alt.mp3"
    );

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "w_one",
      status: "loading",
      errorItemId: null,
    });
    await rerender(<StruggleWordsCard struggleWords={ITEMS} onPracticeStruggles={jest.fn()} />);

    expect(getByLabelText("Beluister uitspraak van bayto").props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    expect(getByLabelText("Beluister uitspraak van slomo").props.accessibilityState).toMatchObject({
      disabled: false,
      busy: false,
    });

    mockUseAudioPlaybackState.mockReturnValue({
      activeItemId: "w_one",
      status: "playing",
      errorItemId: null,
    });
    await rerender(<StruggleWordsCard struggleWords={ITEMS} onPracticeStruggles={jest.fn()} />);

    expect(getByLabelText("Stop audio")).toBeTruthy();
    expect(getByLabelText("Beluister uitspraak van slomo")).toBeTruthy();
  });

  test("adds no shadow on top of the shared card", async () => {
    const { toJSON } = await render(
      <StruggleWordsCard struggleWords={ITEMS} onPracticeStruggles={jest.fn()} />
    );
    expect(StyleSheet.flatten(toJSON()?.props.style).shadowColor).toBeUndefined();
  });
});
