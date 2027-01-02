import { renderHook } from "@testing-library/react-native";
import { useScriptLessonController } from "../../../src/features/alphabet/hooks/useScriptLessonController";
import { loadScriptLessonDeck } from "../../../src/features/alphabet/model/scriptLessonDeckLoader";
import { useAppStore } from "../../../src/store/useAppStore";
import { useBesidePath } from "../../helpers/besidePath";

jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("../../../src/engine/tracker", () => ({}));
jest.mock("../../../src/features/alphabet/model/scriptLessonDeckLoader", () => ({
  loadScriptLessonContent: () => ({
    letters: [],
    vowels: [],
    anchorWords: [],
    allScriptItemIds: [],
  }),
  loadScriptLessonDeck: jest.fn(() => ({
    lesson: { id: "script_01_letters_a", mode: "letters" },
    steps: [],
    introCards: [],
    questions: [],
    speakPrompts: [],
    writePrompts: [],
    totalQuizQuestions: 0,
  })),
}));

async function open() {
  const { result } = await renderHook(() =>
    useScriptLessonController({ id: "script_01_letters_a" })
  );
  const { speakingMode } = jest.mocked(loadScriptLessonDeck).mock.lastCall![0];
  return { deckMode: speakingMode, offersSpeaking: result.current.hasSpeakingSupport };
}

afterEach(() => {
  jest.restoreAllMocks();
  useAppStore.setState({ learningGoal: "speak" });
});

test("a learner who only reads and writes gets no speaking in a script lesson", async () => {
  useAppStore.setState({ learningGoal: "read_write", scriptSpeakingMode: "all" });
  expect(await open()).toEqual({ deckMode: "all", offersSpeaking: true });

  useBesidePath();
  expect(await open()).toEqual({ deckMode: "silent", offersSpeaking: false });
  expect(useAppStore.getState().scriptSpeakingMode).toBe("all");
  useAppStore.setState({ learningGoal: "speak" });
  expect(await open()).toEqual({ deckMode: "all", offersSpeaking: true });
});
