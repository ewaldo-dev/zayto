import { prepareDictionaryEntries } from "../../../src/features/dictionary/dictionaryModel";
import {
  countWrappedLines,
  resolveDictionaryHeaderHeight,
  resolveDictionaryRowLayout,
} from "../../../src/features/dictionary/dictionaryRowLayout";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";

const prepare = (translationNl: string, suraytSerto = "ܒܰܝܬܳܐ") =>
  prepareDictionaryEntries([
    {
      word: { ...SAMPLE_WORDS[0], translationNl, suraytLat: "bayto", suraytSerto },
      lessonTitleNl: null,
      lessonOrderIndex: null,
      lessons: [],
      learningState: "new",
      repetitions: 0,
      hasConjugations: false,
    },
  ])[0];

const PHONE = { listWidth: 360, fontScale: 1 };
const LONG = "het is tijd - het is tijd om te vertrekken en naar huis te gaan";

describe("dictionary row layout", () => {
  test("counts lines on word boundaries and splits words that never fit", () => {
    expect(countWrappedLines([], 1, 10)).toBe(0);
    expect(countWrappedLines([4], 1, 10)).toBe(1);
    expect(countWrappedLines([3, 5, 4], 1, 9)).toBe(2);
    expect(countWrappedLines([25], 1, 10)).toBe(3);
  });

  test("short words reserve one line per text", () => {
    expect(resolveDictionaryRowLayout(prepare("huis"), PHONE, "nl")).toEqual({
      isStacked: false,
      height: 62,
    });
    expect(resolveDictionaryRowLayout(prepare("steen", "ܩܰܫܳܐ ܆ ܓ̰ܶܕܳܐ"), PHONE, "nl")).toEqual({
      isStacked: true,
      height: 98,
    });
  });

  test("a row grows with a long title, a narrow screen, and a larger font", () => {
    const height = (listWidth: number, fontScale: number) =>
      resolveDictionaryRowLayout(prepare(LONG), { listWidth, fontScale }, "nl").height;
    expect(height(360, 1)).toBeGreaterThan(62);
    expect(height(320, 1)).toBeGreaterThanOrEqual(height(360, 1));
    expect(height(320, 2)).toBeGreaterThan(height(320, 1));
    expect(height(640, 1)).toBeLessThan(height(320, 1));
  });

  // Heights measured in Chromium with the bundled fonts.
  test.each([
    ["lerares", "ܡܰܠܦܳܢܝܬ݂ܐ", 320, 1, 98],
    ["jullie maken, doen", "ܟܳܣܰܝܡܝܬܘ", 320, 1, 98],
    ["zij bellen", "ܟܳܡܬܰܠܦܷܢܝ", 360, 1.3, 119],
  ])("never breaks the Serto word of %s", (nl, serto, listWidth, fontScale, measuredHeight) => {
    const layout = resolveDictionaryRowLayout(prepare(nl, serto), { listWidth, fontScale }, "nl");
    expect(layout.isStacked).toBe(true);
    expect(layout.height).toBeGreaterThanOrEqual(measuredHeight);
    expect(layout.height).toBeLessThan(measuredHeight + 10);
  });

  test("keeps a long Serto word beside the text when the screen is wide enough", () => {
    const item = prepare("lerares", "ܡܰܠܦܳܢܝܬ݂ܐ");
    expect(resolveDictionaryRowLayout(item, { listWidth: 640, fontScale: 1 }, "nl").isStacked).toBe(
      false
    );
  });

  test("stacks a row when one word does not fit beside the Serto text", () => {
    const item = prepare("verantwoordelijkheid");
    expect(resolveDictionaryRowLayout(item, { listWidth: 320, fontScale: 1 }, "nl").isStacked).toBe(
      true
    );
    expect(resolveDictionaryRowLayout(item, { listWidth: 640, fontScale: 1 }, "nl").isStacked).toBe(
      false
    );
  });
});

describe("dictionary header height", () => {
  const header = { title: "Les 12: Op bezoek bij familie in het dorp", subtitle: "24 woorden" };

  test("keeps 44 for a title on one line", () => {
    expect(resolveDictionaryHeaderHeight({ title: "A", subtitle: "9 woorden" }, PHONE)).toBe(44);
  });

  test("grows with a wrapping title, a narrow list, and a large font", () => {
    const large = resolveDictionaryHeaderHeight(header, { listWidth: 360, fontScale: 1.5 });
    expect(large).toBeGreaterThan(44);
    expect(
      resolveDictionaryHeaderHeight(header, { listWidth: 320, fontScale: 1.5 })
    ).toBeGreaterThanOrEqual(large);
  });
});
