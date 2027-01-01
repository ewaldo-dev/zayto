import { act, renderHook } from "@testing-library/react-native";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { playCue } from "../../../src/engine/feedbackSounds";
import { endSession } from "../../../src/engine/sessionFeedback";
import { recordStoryCompletionRewards } from "../../../src/engine/tracker";
import { useChapterStoryController } from "../../../src/features/chapter-story/hooks/useChapterStoryController";
import { getChapterStories } from "../../../src/features/chapter-story/model/chapterStoryModel";

const CHAPTER_STORIES = getChapterStories();

const mockRecordStory = jest.fn(() => ({ awardedXp: 25 }));

jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/engine/sessionFeedback", () => ({ endSession: jest.fn() }));
jest.mock("../../../src/engine/tracker", () => ({ recordStoryCompletionRewards: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/hooks/useAudioSequencePlayer", () => ({
  useAudioSequencePlayer: () => ({ stop: jest.fn(), stopPreview: jest.fn() }),
}));
jest.mock("../../../src/core/db/repositories", () => ({
  chapterStoryRepository: {
    getStorySentencesBySection: () => [],
    getStoryWordLookup: () => ({}),
    getKnownWordIds: () => new Set(),
    isStoryCompleted: () => false,
    recordStoryCompletionWithXp: () => mockRecordStory(),
  },
  studyContentRepository: {
    getReadingPreferences: () => ({ scriptMode: "dual", playbackRate: 1 }),
  },
}));

const cues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);

async function openQuestions() {
  const hook = await renderHook(() =>
    useChapterStoryController(CHAPTER_STORIES[0].id, { current: null })
  );
  await act(async () => hook.result.current.goToQuestions());
  jest.mocked(triggerSelectionHaptic).mockClear();
  jest.mocked(playCue).mockClear();
  return hook.result;
}

describe("useChapterStoryController feedback", () => {
  beforeEach(() => jest.clearAllMocks());

  test("an answer gives one cue and one haptic, a second tap nothing", async () => {
    const result = await openQuestions();
    const { id, correctOptionNl } = result.current.shuffledQuestions[0];
    await act(async () => {
      result.current.handleSelectAnswer(id, correctOptionNl);
      result.current.handleSelectAnswer(id, "iets anders");
    });
    expect(cues()).toEqual(["correct-1"]);
    expect(jest.mocked(triggerNotificationHaptic).mock.calls).toEqual([["success"]]);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
  });

  test("only answered questions are progress to lose on leaving", async () => {
    const result = await openQuestions();
    expect(result.current.hasSessionProgress).toBe(false);
    const { id, correctOptionNl } = result.current.shuffledQuestions[0];
    await act(async () => result.current.handleSelectAnswer(id, correctOptionNl));
    expect(result.current.hasSessionProgress).toBe(true);
    expect(result.current.sessionSoFar).toEqual({
      firstTryCorrect: 1,
      firstTryTotal: 1,
      spokenCount: 0,
      hasRightAnswer: true,
    });
  });

  test.each([true, false])("answers that are right (%s) end the story once", async (isRight) => {
    const result = await openQuestions();
    for (const { id, correctOptionNl } of result.current.shuffledQuestions) {
      const answer = isRight ? correctOptionNl : "iets anders";
      await act(async () => result.current.handleSelectAnswer(id, answer));
      await act(async () => result.current.handleAdvanceQuestion());
    }
    expect(result.current.phase).toBe("complete");
    expect(jest.mocked(endSession).mock.calls).toEqual([[isRight]]);
    expect(jest.mocked(recordStoryCompletionRewards).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(endSession).mock.invocationCallOrder[0]
    );
  });

  test("the first time to the questions finishes the reading, a look back does not", async () => {
    const { result } = await renderHook(() =>
      useChapterStoryController(CHAPTER_STORIES[0].id, { current: null })
    );
    await act(async () => result.current.startReading());
    expect(cues()).toEqual([]);
    await act(async () => result.current.goToQuestions());
    expect(cues()).toEqual(["completion-1"]);
    await act(async () => result.current.returnToStoryFromQuestions());
    await act(async () => result.current.goToQuestions());
    expect(cues()).toEqual(["completion-1"]);
  });
});
