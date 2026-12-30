import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { DictionaryWordEntry } from "../../../src/core/db/repositories/WordRepository";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { suraytAudio } from "../../../src/engine/audio";
import { WordDetailLinkedWords } from "../../../src/features/dictionary/components/WordDetailLinkedWords";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));

const THEME = buildSuryoyeTheme("light");
const LONG_TITLE = "het is tijd om te vertrekken en naar huis te gaan";

const makeEntry = (id: string, translationNl: string): DictionaryWordEntry => ({
  word: { ...SAMPLE_WORDS[0], id, translationNl, suraytLat: "bayto" },
  lessonTitleNl: null,
  lessonOrderIndex: null,
  lessons: [],
  learningState: "learning",
  repetitions: 1,
  hasConjugations: false,
});

describe("WordDetailLinkedWords", () => {
  test("opens the word once with one haptic and stops running audio", async () => {
    const onSelectWord = jest.fn();
    const { getByRole } = await render(
      <WordDetailLinkedWords
        title="Verwante woorden"
        entries={[makeEntry("w1", "huis")]}
        theme={THEME}
        onSelectWord={onSelectWord}
      />
    );
    fireEvent.press(getByRole("button", { name: "huis, bayto" }));
    expect(onSelectWord).toHaveBeenCalledWith("w1");
    expect(suraytAudio.stop).toHaveBeenCalledTimes(1);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  test("wraps a long translation and keeps a 44pt target", async () => {
    const { getByText, getByRole } = await render(
      <WordDetailLinkedWords
        title="Verwante woorden"
        entries={[makeEntry("w1", LONG_TITLE)]}
        theme={THEME}
        onSelectWord={jest.fn()}
      />
    );
    expect(getByText(LONG_TITLE).props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(getByRole("button").props.style).minHeight).toBeGreaterThanOrEqual(
      44
    );
  });

  test("the row keeps its own side padding, because the card has none", async () => {
    const { getByRole } = await render(
      <WordDetailLinkedWords
        title="Verwante woorden"
        entries={[makeEntry("w1", "huis")]}
        theme={THEME}
        onSelectWord={jest.fn()}
      />
    );
    expect(StyleSheet.flatten(getByRole("button").props.style).paddingHorizontal).toBe(12);
  });

  test("shows nothing without words", async () => {
    const { toJSON } = await render(
      <WordDetailLinkedWords title="x" entries={[]} theme={THEME} onSelectWord={jest.fn()} />
    );
    expect(toJSON()).toBeNull();
  });
});
