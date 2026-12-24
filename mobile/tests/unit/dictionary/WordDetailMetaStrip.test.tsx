import { render } from "@testing-library/react-native";
import type {
  DictionaryWordEntry,
  WordLessonRef,
} from "../../../src/core/db/repositories/WordRepository";
import { WordDetailMetaStrip } from "../../../src/features/dictionary/components/WordDetailMetaStrip";
import { buildSuryoyeTheme } from "../../../src/theme/colors";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

const THEME = buildSuryoyeTheme("light");

function makeEntry(lessonOverrides: {
  lessons: WordLessonRef[];
  lessonOrderIndex: number | null;
  lessonTitleNl: string | null;
}): DictionaryWordEntry {
  const word = {
    ...SAMPLE_WORDS[0],
    id: "w_context_test",
    suraytLat: "bayto",
    suraytLatSearch: "bayto",
    translationNl: "huis",
  };
  return {
    word,
    lessonTitleNl: lessonOverrides.lessonTitleNl,
    lessonOrderIndex: lessonOverrides.lessonOrderIndex,
    lessons: lessonOverrides.lessons,
    learningState: "new",
    repetitions: 0,
    hasConjugations: false,
  };
}

describe("WordDetailMetaStrip lesson-order context", () => {
  test("shows bare 'Komt later' when the lesson pill already contains the lesson number", async () => {
    const entry = makeEntry({
      lessonOrderIndex: 12,
      lessonTitleNl: "Les 12: Op reis",
      lessons: [
        {
          lessonId: "lesson_12",
          titleNl: "Les 12: Op reis",
          orderIndex: 12,
          contextTranslationNl: null,
        },
      ],
    });
    const { getByText, queryByText } = await render(
      <WordDetailMetaStrip entry={entry} activeLessonOrder={3} theme={THEME} />
    );

    expect(getByText("Komt later")).toBeTruthy();
    expect(queryByText("Komt later (Les 12)")).toBeNull();
    expect(getByText("Les 12: Op reis")).toBeTruthy();
  });

  test("omits the lesson number for multi-lesson words because the lessons pill lists them", async () => {
    const entry = makeEntry({
      lessonOrderIndex: 12,
      lessonTitleNl: "Les 12: Op reis",
      lessons: [
        {
          lessonId: "lesson_12",
          titleNl: "Les 12: Op reis",
          orderIndex: 12,
          contextTranslationNl: null,
        },
        {
          lessonId: "lesson_20",
          titleNl: "Les 20: Studie",
          orderIndex: 20,
          contextTranslationNl: null,
        },
      ],
    });
    const { getByText, queryByText } = await render(
      <WordDetailMetaStrip entry={entry} activeLessonOrder={3} theme={THEME} />
    );

    expect(getByText("Komt later")).toBeTruthy();
    expect(getByText("Lessen 12, 20")).toBeTruthy();
    expect(queryByText("Komt later (Les 12)")).toBeNull();
  });

  test("labels words without an active path lesson as extra vocabulary", async () => {
    const entry = makeEntry({
      lessonOrderIndex: null,
      lessonTitleNl: null,
      lessons: [],
    });
    const { getByText, queryByText } = await render(
      <WordDetailMetaStrip entry={entry} activeLessonOrder={3} theme={THEME} />
    );

    expect(getByText("Extra woordenschat")).toBeTruthy();
    expect(queryByText("Nog niet behandeld")).toBeNull();
  });

  test("shows no context pill for words at or before the active lesson", async () => {
    const entry = makeEntry({
      lessonOrderIndex: 2,
      lessonTitleNl: "Les 2: Familie",
      lessons: [
        {
          lessonId: "lesson_02",
          titleNl: "Les 2: Familie",
          orderIndex: 2,
          contextTranslationNl: null,
        },
      ],
    });
    const { queryByText } = await render(
      <WordDetailMetaStrip entry={entry} activeLessonOrder={5} theme={THEME} />
    );

    expect(queryByText(/Komt later/)).toBeNull();
    expect(queryByText("Extra woordenschat")).toBeNull();
  });
});
