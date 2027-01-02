import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet, ViewStyle } from "react-native";
import { DictionaryWordRow } from "../../../src/features/dictionary/components/DictionaryWordRow";
import {
  computeDictionaryItemLayouts,
  prepareDictionaryEntries,
} from "../../../src/features/dictionary/dictionaryModel";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("../../../src/components/audio/BoundAudioIconButton", () => ({
  BoundAudioIconButton: () => null,
}));

const LONG = "het is tijd - het is tijd om te vertrekken en naar huis te gaan";
const METRICS = { listWidth: 320, fontScale: 1.3 };
const [ITEM] = prepareDictionaryEntries([
  {
    word: { ...SAMPLE_WORDS[0], translationNl: LONG, suraytLat: "bayto", suraytSerto: "ܒܰܝܬܳܐ" },
    lessonTitleNl: null,
    lessonOrderIndex: null,
    lessons: [],
    learningState: "new",
    repetitions: 0,
    hasConjugations: false,
  },
]);

describe("DictionaryWordRow", () => {
  test.each(["nl", "surayt"] as const)("never cuts off a title (%s first)", async (language) => {
    const onPressRow = jest.fn();
    const { getByText, getByRole, toJSON } = await render(
      <DictionaryWordRow
        item={ITEM}
        theme={buildSuryoyeTheme("light")}
        metrics={METRICS}
        primaryLanguage={language}
        onPressRow={onPressRow}
        onPressAudio={jest.fn()}
      />
    );
    expect(getByText(LONG).props.numberOfLines).toBeUndefined();
    expect(getByText("bayto").props.numberOfLines).toBeUndefined();

    const label = language === "nl" ? `${LONG}, bayto` : `bayto, ${LONG}`;
    fireEvent.press(getByRole("button", { name: label }));
    expect(onPressRow).toHaveBeenCalledWith(ITEM.entry);

    // The list jumps by these estimates, so the row must reserve at least the same height.
    const root = toJSON() as unknown as { props: { style: ViewStyle[] } };
    const card = StyleSheet.flatten(root.props.style) ?? {};
    const [layout] = computeDictionaryItemLayouts(
      [{ type: "word", key: "w", item: ITEM }],
      METRICS,
      language
    );
    expect(card.height).toBeUndefined();
    expect(Number(card.minHeight) + Number(card.marginBottom)).toBe(layout.length);
  });

  test("renders silent words without audio icon or 'geen opname' text", async () => {
    const [silentItem] = prepareDictionaryEntries([
      {
        word: {
          ...SAMPLE_WORDS[0],
          translationNl: "Arameeër",
          suraytLat: "Suryoyo",
          suraytSerto: "ܣܘܪܝܳܝܐ",
          audioUrl: null,
          audioAltUrl: null,
        },
        lessonTitleNl: null,
        lessonOrderIndex: null,
        lessons: [],
        learningState: "new",
        repetitions: 0,
        hasConjugations: false,
      },
    ]);
    const { getByText, queryByText } = await render(
      <DictionaryWordRow
        item={silentItem}
        theme={buildSuryoyeTheme("light")}
        metrics={METRICS}
        onPressRow={jest.fn()}
        onPressAudio={jest.fn()}
      />
    );
    expect(getByText("Suryoyo")).toBeTruthy();
    expect(queryByText(/geen opname/i)).toBeNull();
  });
});
