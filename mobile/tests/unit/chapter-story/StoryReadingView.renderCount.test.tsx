import React, { useRef } from "react";
import { act, render } from "@testing-library/react-native";
import { StoryReadingView } from "../../../src/features/chapter-story/components/StoryReadingView";
import { useChapterStoryController } from "../../../src/features/chapter-story/hooks/useChapterStoryController";
import { getChapterStories } from "../../../src/features/chapter-story/model/chapterStoryModel";

const CHAPTER_STORIES = getChapterStories();

const mockListeners = new Set<() => void>();
let mockState = { activeItemId: null as string | null, status: "idle", errorItemId: null };
const mockRenders: Record<string, number> = {};

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    subscribe: (listener: () => void) => {
      mockListeners.add(listener);
      return () => mockListeners.delete(listener);
    },
    getPlaybackState: () => mockState,
    playPronunciation: () => Promise.resolve(true),
    stopOwned: jest.fn(),
    stopPreview: jest.fn(),
    stop: jest.fn(),
  },
}));
jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../../../src/core/db/repositories", () => ({
  chapterStoryRepository: {
    getStorySentencesBySection: () =>
      ["a", "b", "c"].map((id) => ({
        id,
        suraytLat: "Shlomo",
        suraytSerto: "",
        translationNl: "Hallo",
        audioUrl: "u",
      })),
    getStoryWordLookup: () => ({}),
    getKnownWordIds: () => new Set(),
    isStoryCompleted: () => false,
  },
  studyContentRepository: {
    getReadingPreferences: () => ({ scriptMode: "latin", playbackRate: 1 }),
    setReadingPreferences: jest.fn(),
  },
}));
jest.mock("../../../src/engine/tracker", () => ({ recordStoryCompletionRewards: jest.fn() }));
// Same shallow memo as the real card, so an unstable prop shows up as an extra render.
jest.mock("../../../src/features/chapter-story/components/StorySentenceCard", () => {
  const ReactLib = jest.requireActual<typeof React>("react");
  return {
    StorySentenceCard: ReactLib.memo(function MockCard({
      model,
    }: {
      model: { sentence: { id: string } };
    }) {
      const { id } = model.sentence;
      ReactLib.useEffect(() => {
        mockRenders[id] = (mockRenders[id] ?? 0) + 1;
      });
      return null;
    }),
  };
});

const Harness: React.FC = () => {
  const scrollRef = useRef(null);
  const ctrl = useChapterStoryController(CHAPTER_STORIES[0].id, scrollRef);
  return (
    <StoryReadingView ctrl={ctrl} scrollRef={scrollRef} bottomInset={0} onExitToPath={jest.fn()} />
  );
};

test("an audio status change only re-renders the sentence card it belongs to", async () => {
  await render(<Harness />);
  expect(mockRenders).toEqual({ a: 1, b: 1, c: 1 });

  for (const status of ["loading", "playing", "idle"]) {
    await act(async () => {
      mockState = {
        activeItemId: status === "idle" ? null : "story_sent_b",
        status,
        errorItemId: null,
      };
      mockListeners.forEach((listener) => listener());
    });
  }

  expect(mockRenders).toEqual({ a: 1, b: 4, c: 1 });
});

test("the real sentence card is memoized", () => {
  const { StorySentenceCard } = jest.requireActual(
    "../../../src/features/chapter-story/components/StorySentenceCard"
  );
  expect(StorySentenceCard.$$typeof).toBe(Symbol.for("react.memo"));
});
