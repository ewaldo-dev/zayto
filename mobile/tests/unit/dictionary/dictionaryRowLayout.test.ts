import { prepareDictionaryEntries } from "../../../src/features/dictionary/dictionaryModel";
import {
  countWrappedLines,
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
    expect(countWrappedLines("", 10)).toBe(0);
    expect(countWrappedLines("huis", 10)).toBe(1);
    expect(countWrappedLines("het grote huis", 9)).toBe(2);
    expect(countWrappedLines("aaaaaaaaaaaaaaaaaaaaaaaaa", 10)).toBe(3);
  });

  test("short words keep the compact and stacked heights", () => {
    expect(resolveDictionaryRowLayout(prepare("huis"), PHONE, "nl")).toEqual({
      isStacked: false,
      height: 62,
    });
    expect(resolveDictionaryRowLayout(prepare("steen", "ܩܰܫܳܐ ܆ ܓ̰ܶܕܳܐ"), PHONE, "nl")).toEqual({
      isStacked: true,
      height: 118,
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
