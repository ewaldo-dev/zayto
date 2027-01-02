import { act, renderHook } from "@testing-library/react-native";
import { useParadigmPracticeController } from "../../../src/features/paradigms/hooks/useParadigmPracticeController";

const mockRecordParadigmTurn = jest.fn();
const mockEndSession = jest.fn();
const mockGetNextReviewAt = jest.fn();

jest.mock("../../../src/engine/tracker", () => ({
  recordParadigmTurn: (params: unknown) => mockRecordParadigmTurn(params),
}));
jest.mock("../../../src/engine/sessionFeedback", () => ({
  endSession: (...args: unknown[]) => mockEndSession(...args),
}));
jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { playPronunciation: jest.fn(), stop: jest.fn(), stopOwned: jest.fn() },
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/features/paradigms/hooks/useGrammarPlayback", () => ({
  useGrammarPlayback: () => ({ isReady: true, isLastBeat: true, next: jest.fn() }),
}));
jest.mock("../../../src/core/db/repositories", () => {
  const form = (person: string, lat: string, serto: string, nl: string, orderIndex: number) => ({
    paradigmId: "par_hond",
    person,
    suraytLat: lat,
    suraytSerto: serto,
    translationNl: nl,
    origin: "source",
    wordId: null,
    orderIndex,
    audioUrl: null,
    audioAltUrl: null,
  });
  const entry = {
    paradigm: {
      id: "par_hond",
      kind: "animal",
      nameNl: "hond",
      root: null,
      stem: null,
      tense: null,
      noteNl: null,
      orderIndex: 1,
    },
    forms: [form("sg", "kalbo", "ܟܰܠܒܐ", "hond", 1), form("pl", "kalbe", "ܟܰܠܒܶܐ", "honden", 2)],
  };
  return {
    paradigmRepository: {
      getParadigmGroupById: () => ({ id: "par_hond", paradigms: [entry] }),
      getAllParadigmsWithForms: () => [entry],
      getTranslatedAudioSentences: () => [],
    },
    paradigmProgressRepository: {
      getFormProgress: () => [],
      getNextReviewAt: () => mockGetNextReviewAt(),
    },
  };
});

const RIGHT = {
  type: "SUBMIT_ANSWER" as const,
  isCorrect: true,
  verdict: "exact" as const,
  matchedOtherForm: null,
  matchedOtherTense: null,
};

/** Answers everything right until the lesson reaches its end. */
async function finishLesson() {
  const { result } = await renderHook(() => useParadigmPracticeController("par_hond"));
  for (let i = 0; i < 20 && result.current.state.phase !== "completed"; i += 1) {
    await act(async () => {
      const { phase } = result.current.state;
      if (phase === "question") result.current.handleSubmitAnswer(RIGHT);
      else if (phase === "speak") result.current.handleSpeakComplete("confident");
      else result.current.handleNext();
    });
  }
  expect(result.current.state.phase).toBe("completed");
  return result;
}

describe("saving a paradigm lesson", () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetNextReviewAt.mockReturnValue(null);
    warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => warn.mockRestore());

  test("a failed save celebrates nothing, and trying again stores the lesson once", async () => {
    mockRecordParadigmTurn.mockRejectedValueOnce(new Error("disk full"));
    const result = await finishLesson();
    expect(result.current.isSaveFailed).toBe(true);
    expect(result.current.savedResult).toBeNull();
    expect(mockEndSession).not.toHaveBeenCalled();

    let finish!: () => void;
    mockRecordParadigmTurn.mockImplementation(
      () => new Promise<void>((resolve) => (finish = resolve))
    );
    await act(async () => {
      void result.current.retrySave();
      void result.current.retrySave();
    });
    expect(result.current.isSaving).toBe(true);
    expect(mockRecordParadigmTurn).toHaveBeenCalledTimes(2);

    await act(async () => finish());
    expect(result.current.isSaving).toBe(false);
    expect(result.current.isSaveFailed).toBe(false);
    expect(result.current.savedResult).not.toBeNull();
    expect(mockEndSession).toHaveBeenCalledTimes(1);
    await act(async () => void result.current.retrySave());
    expect(mockRecordParadigmTurn).toHaveBeenCalledTimes(2);
  });

  test("a stored lesson stays stored when the next review date cannot be read", async () => {
    mockRecordParadigmTurn.mockResolvedValue({ xpEarned: 10, rating: 3 });
    mockGetNextReviewAt.mockImplementation(() => {
      throw new Error("locked");
    });
    const result = await finishLesson();
    expect(result.current.isSaveFailed).toBe(false);
    expect(result.current.savedResult?.nextReviewNl).toBeNull();
  });
});
