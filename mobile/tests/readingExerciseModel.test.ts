import type { ReadingTextItem } from "../src/core/db/repositories";
import {
  buildExerciseTabs,
  computeNextFocusIndex,
  computeOverallProgress,
  extractRowScripts,
  findResumeTarget,
  flattenTrackableItems,
  hasVisibleRowsUnderFilter,
  isTrackableExerciseRow,
} from "../src/features/reading/model/readingExerciseModel";
import { getGrammarTermDefinition } from "../src/features/reading/model/grammarTermGlossary";

function makeSampleStory(): ReadingTextItem {
  return {
    id: "read_07",
    orderIndex: 7,
    sourceSection: "3.7",
    titleSuraytLat: "Tre clayme m Arkaḥ",
    titleSuraytSerto: "ܬܪܶܐ ܥܠܰܝܡܶܐ ܡܐܰܪܟܰܚ",
    titleNl: "Twee jongens uit Arkaḥ",
    authorLat: "",
    authorSerto: "",
    paragraphs: [
      {
        serto: "ܐܘ ܓܰܒܪܐ",
        latin: "U Gabro",
        latinMarked: "U Gabro",
        nl: "Gabro",
        audioUrl: null,
        audioAltUrl: null,
        audioVerified: false,
      },
    ],
    commentaryNl: "",
    glossary: [],
    exercises: [
      {
        id: "ex_a",
        lessonId: null,
        sourceSection: "3.7",
        exerciseNumber: 1,
        instructionNl: "Begripsvragen",
        sectionKey: "A",
        sectionTitleNl: "Begripsvragen over het verhaal",
        layout: "questions",
        exerciseKind: "open_question",
        items: [
          {
            cells: ["1. Question A1", "ܫܘܳܠܐ 1"],
            audioCandidates: [],
            questionNl: "1. Vraag A1",
            answerNl: "Antwoord A1",
            hintParagraphIndex: 0,
          },
          {
            cells: ["2. Question A2", "ܫܘܳܠܐ 2"],
            audioCandidates: [],
            questionNl: "2. Vraag A2",
            answerNl: "Antwoord A2",
          },
        ],
      },
      {
        id: "ex_b",
        lessonId: null,
        sourceSection: "3.7",
        exerciseNumber: 2,
        instructionNl: "Splits de ontkenning",
        sectionKey: "B",
        sectionTitleNl: "Grammaticavragen",
        layout: "grouped",
        exerciseKind: "grammar_rows",
        grammarTerms: ["esoro_di_mrimonuto", "serso"],
        items: [
          {
            cells: ["lëzze", "ܠܐܷܙܙܶܗ"],
            audioCandidates: [],
            isExample: true,
            exampleExplanationNl: "Voorbeeld uitleg",
          },
          {
            cells: ["lule", "ܠܘܠܶܗ"],
            audioCandidates: [],
            answerFields: [{ labelNl: "Gesplitst", latin: "lo hule", serto: "ܠܐ ܗܘܠܶܗ" }],
          },
          {
            cells: ["lawina", "ܠܰܘܝܢܰܐ"],
            audioCandidates: [],
            answerFields: [{ labelNl: "Gesplitst", latin: "lo hawina", serto: "ܠܐ ܗܰܘܝܢܰܐ" }],
          },
        ],
      },
      {
        id: "ex_c",
        lessonId: null,
        sourceSection: "3.7",
        exerciseNumber: 3,
        instructionNl: "Algemene vragen",
        sectionKey: "C",
        sectionTitleNl: "Algemene vragen",
        layout: "questions",
        exerciseKind: "open_question",
        items: [
          {
            cells: ["1. Question C1", "ܫܘܳܠܐ C1"],
            audioCandidates: [],
            questionNl: "1. Vraag C1",
            answerNl: "Antwoord C1",
          },
        ],
      },
    ],
  };
}

describe("readingExerciseModel", () => {
  test("counts 100% of grammar rows and open questions while excluding pure examples", () => {
    const story = makeSampleStory();
    const tabs = buildExerciseTabs(story, {
      ex_a_0: "understood",
      ex_b_1: "practice",
    });

    expect(tabs.map((t) => t.key)).toEqual(["A", "B", "C"]);
    expect(tabs[0].totalCount).toBe(2);
    expect(tabs[0].understoodCount).toBe(1);
    expect(tabs[1].totalCount).toBe(2); // row 0 is example, rows 1 & 2 are trackable
    expect(tabs[1].practiceCount).toBe(1);
    expect(tabs[2].totalCount).toBe(1);

    const overall = computeOverallProgress(tabs);
    expect(overall.totalItems).toBe(5);
    expect(overall.understoodCount).toBe(1);
    expect(overall.practiceCount).toBe(1);
    expect(overall.progressPct).toBe(20);
  });

  test("flattenTrackableItems preserves stable qKeys and excludes examples", () => {
    const story = makeSampleStory();
    const flat = flattenTrackableItems(story);
    expect(flat.map((f) => f.qKey)).toEqual(["ex_a_0", "ex_a_1", "ex_b_1", "ex_b_2", "ex_c_0"]);
    expect(flat[2].itemOrdinalInExercise).toBe(1);
    expect(flat[2].totalItemsInExercise).toBe(2);
  });

  test("findResumeTarget returns first non-understood item and null when 100% done", () => {
    const story = makeSampleStory();
    expect(findResumeTarget(story, {})?.qKey).toBe("ex_a_0");
    expect(findResumeTarget(story, { ex_a_0: "understood", ex_a_1: "understood" })?.qKey).toBe(
      "ex_b_1"
    );
    expect(
      findResumeTarget(story, {
        ex_a_0: "understood",
        ex_a_1: "understood",
        ex_b_1: "understood",
        ex_b_2: "understood",
        ex_c_0: "understood",
      })
    ).toBeNull();
  });

  test("filter and script extraction helpers behave accurately", () => {
    const story = makeSampleStory();
    expect(isTrackableExerciseRow(story.exercises[1].items[0])).toBe(false);
    expect(hasVisibleRowsUnderFilter(story.exercises[1], { ex_b_1: "practice" }, "practice")).toBe(
      true
    );
    expect(hasVisibleRowsUnderFilter(story.exercises[1], {}, "practice")).toBe(false);

    const scripts = extractRowScripts(["lule", "ܠܘܠܶܗ"]);
    expect(scripts.latin).toBe("lule");
    expect(scripts.serto).toBe("ܠܘܠܶܗ");

    const term = getGrammarTermDefinition("serso");
    expect(term?.labelNl).toBe("Wortel");
  });

  test("computeNextFocusIndex avoids skipping shifted items under practice filter", () => {
    expect(computeNextFocusIndex(0, 3, "all")).toBe(1);
    expect(computeNextFocusIndex(2, 3, "all")).toBe(2);
    expect(computeNextFocusIndex(0, 3, "practice")).toBe(0);
    expect(computeNextFocusIndex(1, 3, "practice")).toBe(1);
    expect(computeNextFocusIndex(2, 3, "practice")).toBe(1);
    expect(computeNextFocusIndex(0, 1, "practice")).toBe(0);
  });
});
