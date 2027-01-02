import type { ParadigmEntry } from "../../../src/core/db/repositories/ParadigmRepository";
import type { ParadigmFormProgressRow } from "../../../src/db/schema";
import {
  buildParadigmResult,
  formatNextReviewNl,
} from "../../../src/features/paradigms/model/paradigmResultModel";

const entry = {
  paradigm: { id: "par_color_zwart", kind: "color", nameNl: "zwart", tense: null },
  forms: ["m", "f", "pl"].map((person) => ({ person, suraytLat: person })),
} as unknown as ParadigmEntry;
const row = (person: string, lastIsCorrect: number) =>
  ({ person, lastIsCorrect }) as ParadigmFormProgressRow;

describe("buildParadigmResult", () => {
  test("counts from nothing in the first lesson", () => {
    const result = buildParadigmResult(entry, { m: true, f: false, pl: true }, []);
    expect(result.forms.map((f) => [f.labelNl, f.isKnown])).toEqual([
      ["mannelijk", true],
      ["vrouwelijk", false],
      ["meervoud", true],
    ]);
    expect([result.previousKnownCount, result.knownCount]).toEqual([0, 2]);
  });

  test("lets this lesson replace the stored answers and keeps forms that were not asked", () => {
    const result = buildParadigmResult(entry, { m: false, f: true }, [
      row("m", 1),
      row("f", 0),
      row("pl", 1),
    ]);
    expect(result.forms.map((f) => f.isKnown)).toEqual([false, true, true]);
    expect([result.previousKnownCount, result.knownCount]).toEqual([2, 2]);
  });
});

test("formatNextReviewNl counts calendar days, not hours", () => {
  const evening = new Date(2027, 0, 2, 23, 0).getTime();
  const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
  expect(formatNextReviewNl(at(3, 1), evening)).toBe("Komt morgen terug in Oefenen");
  expect(formatNextReviewNl(at(6, 9), evening)).toBe("Komt over 4 dagen terug in Oefenen");
  expect(formatNextReviewNl(at(2, 9), evening)).toBe("Komt vandaag terug in Oefenen");
});
