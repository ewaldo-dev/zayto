import { act, renderHook } from "@testing-library/react-native";
import type { AudioPlaybackSnapshot, PlayPronunciationOptions } from "../../../src/engine/audio";
import { useReadingDetailController } from "../../../src/features/reading/hooks/useReadingDetailController";

const mockListeners = new Set<() => void>();
let mockState: AudioPlaybackSnapshot = { activeItemId: null, status: "idle", errorItemId: null };
let mockFinish: (() => void) | null = null;
const mockPlay = jest.fn<void, [string]>();
const mockStopOwned = jest.fn();
const mockSetBookmark = jest.fn();

const mockSetState = (
  status: AudioPlaybackSnapshot["status"],
  activeItemId: string | null = null
) => {
  mockState = { activeItemId, status, errorItemId: null };
  mockListeners.forEach((listener) => listener());
};

jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    subscribe: (listener: () => void) => {
      mockListeners.add(listener);
      return () => mockListeners.delete(listener);
    },
    getPlaybackState: () => mockState,
    playPronunciation: async (
      itemId: string,
      _url: string | null,
      _rate: number,
      _alt: string | null,
      options: PlayPronunciationOptions
    ) => {
      mockPlay(itemId);
      mockFinish = options.onFinished ?? null;
      mockSetState("playing", itemId);
      return true;
    },
    pause: () => {
      mockSetState("paused", mockState.activeItemId);
      return true;
    },
    stopOwned: () => {
      mockStopOwned();
      mockSetState("idle");
      return true;
    },
    stopPreview: jest.fn(),
    setPlaybackRate: jest.fn(),
  },
}));

const mockParagraph = (num: number, audioUrl: string | null) => ({
  num,
  serto: "",
  lat: `Zin ${num}.`,
  nl: `Zin ${num}.`,
  audioUrl,
  audioAltUrl: null,
});
const mockStory = {
  id: "reading_1",
  glossary: [],
  paragraphs: [
    mockParagraph(1, "https://example.com/0.mp3"),
    mockParagraph(2, "https://example.com/1.mp3"),
    mockParagraph(3, "https://example.com/2.mp3"),
    mockParagraph(4, null),
  ],
};
jest.mock("../../../src/features/reading/model/readingTextModel", () => ({
  alignParagraphSentences: () => [],
  buildOfflineWordAudioIndex: () => new Map(),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  studyContentRepository: {
    getReadingTextById: () => mockStory,
    getReadingPreferences: () => ({ scriptMode: "both", viewMode: "paged", playbackRate: 1 }),
    getReadingBookmark: () => 0,
    getCompletedReadingIds: () => new Set(),
    setReadingBookmark: (...args: unknown[]) => mockSetBookmark(...args),
    setReadingPreferences: jest.fn(),
  },
  wordRepository: { getWordsWithAudio: () => [] },
}));

const scrollRef = { current: null };

async function renderPlaying() {
  const hook = await renderHook(() => useReadingDetailController("reading_1", scrollRef));
  await act(async () => hook.result.current.playParagraphAudio(0));
  expect(mockState).toMatchObject({ activeItemId: "reading_1_para_0", status: "playing" });
  mockStopOwned.mockClear();
  return hook;
}

describe("useReadingDetailController paging while audio is active", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListeners.clear();
    mockFinish = null;
    mockState = { activeItemId: null, status: "idle", errorItemId: null };
  });

  describe.each([
    ["with audio", 1],
    ["without audio", 3],
  ])("to a part %s", (_label, target) => {
    it.each(["playing", "loading", "paused"] as const)("stops %s audio", async (status) => {
      const { result } = await renderPlaying();
      if (status === "loading") {
        await act(async () => mockSetState("loading", "reading_1_para_0"));
      }
      if (status === "paused") {
        await act(async () => result.current.playParagraphAudio(0));
        expect(mockState.status).toBe("paused");
      }
      await act(async () => result.current.goToParagraph(target));
      expect(mockStopOwned).toHaveBeenCalledTimes(1);
      expect(result.current.currentParaIdx).toBe(target);
      expect(result.current.pausedParaIdx).toBeNull();
      expect(mockSetBookmark).toHaveBeenLastCalledWith("reading_1", target);
    });
  });

  it("keeps playing when paging to the part that is already active", async () => {
    const { result } = await renderPlaying();
    await act(async () => result.current.goToParagraph(0));
    expect(mockStopOwned).not.toHaveBeenCalled();
  });

  it("pages along with auto-advance without stopping, also after starting from a pause", async () => {
    const { result } = await renderPlaying();
    await act(async () => result.current.playParagraphAudio(0));
    expect(mockState.status).toBe("paused");

    await act(async () => result.current.playParagraphAudio(1));
    expect(result.current.currentParaIdx).toBe(1);
    expect(mockStopOwned).not.toHaveBeenCalled();

    await act(async () => {
      const finish = mockFinish;
      mockSetState("idle");
      finish?.();
    });
    expect(mockPlay).toHaveBeenLastCalledWith("reading_1_para_2");
    expect(result.current.currentParaIdx).toBe(2);
    expect(mockStopOwned).not.toHaveBeenCalled();
  });

  it("changes only the toggled part so memoized cards of other parts stay untouched", async () => {
    const { result } = await renderHook(() => useReadingDetailController("reading_1", scrollRef));
    await act(async () => result.current.toggleSentenceNl(1, 0));
    const before = result.current;

    await act(async () => result.current.toggleSentenceNl(0, 2));
    await act(async () => result.current.toggleSentencePeek(0, 2));
    const after = result.current;
    expect(after.revealedSentNl[0]).toEqual({ 2: true });
    expect(after.peekedSentences[0]).toEqual({ 2: true });
    expect(after.revealedSentNl[1]).toBe(before.revealedSentNl[1]);
    expect(after.peekedSentences[1]).toBeUndefined();
    for (const key of [
      "playParagraphAudio",
      "openParagraphGlossary",
      "openGlossary",
      "toggleSentenceNl",
      "toggleSentencePeek",
      "glossaryByNum",
      "alignedParagraphs",
    ] as const) {
      expect(after[key]).toBe(before[key]);
    }
  });
});
