import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { ScriptLessonActionModal } from "../../../src/features/learning-path/components/ScriptLessonActionModal";
import type { ScriptLessonStatusItem } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { suraytAudio } from "../../../src/engine/audio";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  Award: () => null,
  BookOpen: () => null,
  Check: () => null,
  ChevronDown: () => null,
  RefreshCw: () => null,
  Volume2: () => null,
  X: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
  },
}));

jest.mock("../../../src/core/db/repositories", () => ({
  alphabetRepository: {
    getAllLetters: () => [
      {
        id: "letter_olaf",
        orderSyriac: 1,
        nameLat: "Olaf",
        latinChar: "a",
        sertoIsolated: "ܐ",
        joiningType: "right_only",
        audioUrl: "https://example.com/olaf.mp3",
        audioAltUrl: "https://example.com/olaf_alt.mp3",
      },
    ],
    getAllVowels: () => [],
  },
}));

const mockPlayPronunciation = jest.mocked(suraytAudio.playPronunciation);

function makeScriptItem(): ScriptLessonStatusItem {
  return {
    lesson: {
      id: "script_1",
      order: 1,
      mode: "letters",
      dashboardTitleNl: "Eerste letters",
      roundMetaNl: "4 letters",
      targetOrderSyriac: [1],
    },
    bestScore: 95,
    isCompleted: true,
    isUnlocked: true,
    isCurrent: false,
    learnedCount: 1,
    totalCount: 1,
  } as unknown as ScriptLessonStatusItem;
}

describe("ScriptLessonActionModal", () => {
  beforeEach(() => {
    mockPlayPronunciation.mockReset();
  });

  test("switches to character list mode, plays audio with audioAltUrl, and returns to actions on list close", async () => {
    const onClose = jest.fn();
    const onRepeatLesson = jest.fn();
    const onOpenPhaseExam = jest.fn();

    const { getByText, getByLabelText, queryByText } = await render(
      <ScriptLessonActionModal
        item={makeScriptItem()}
        onClose={onClose}
        onRepeatLesson={onRepeatLesson}
        onOpenPhaseExam={onOpenPhaseExam}
      />
    );

    expect(getByText("Beste 95%")).toBeTruthy();
    expect(getByText("Fasetoets 1: Het schrift")).toBeTruthy();
    // Two versions exist, so the row promises no number of questions.
    expect(queryByText(/\d+ vragen/)).toBeNull();

    await fireEvent.press(getByText("Tekens & audio uit deze les"));
    expect(getByText("Tekens: Eerste letters")).toBeTruthy();

    await fireEvent.press(getByLabelText("Beluister Olaf"));
    expect(mockPlayPronunciation).toHaveBeenCalledWith(
      "letter_olaf",
      "https://example.com/olaf.mp3",
      1.0,
      "https://example.com/olaf_alt.mp3"
    );

    // Closing list mode returns to the action menu rather than closing the whole modal
    await fireEvent.press(getByLabelText("Sluiten"));
    expect(onClose).not.toHaveBeenCalled();
    expect(queryByText("Schriftles herhalen")).toBeTruthy();
  });
});
