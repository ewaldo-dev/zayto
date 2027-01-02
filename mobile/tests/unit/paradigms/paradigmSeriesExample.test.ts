import type { ParadigmFormEntry } from "../../../src/core/db/repositories/ParadigmRepository";
import type { SentenceRow } from "../../../src/db/schema";
import {
  pickSeriesExample,
  splitParadigmSentenceHighlight,
} from "../../../src/features/paradigms/model/paradigmSentenceMatcher";

const form = (person: string, audioUrl: string | null = null) =>
  ({ person, audioUrl, audioAltUrl: null }) as ParadigmFormEntry;
const sentence = (id: string, wordCount: number) =>
  ({ id, suraytLat: Array(wordCount).fill("bayto").join(" ") }) as SentenceRow;
const pick = (
  examples: { sentence: SentenceRow; matchedForms: ParadigmFormEntry[] }[],
  forms: ParadigmFormEntry[],
  used: string[] = []
) => pickSeriesExample(examples, forms, new Set(used));

describe("pickSeriesExample", () => {
  const silent = form("1sg");
  const recorded = form("3sg_m", "a.mp3");

  test("prefers a form without a recording over a shorter sentence, then the shortest", () => {
    const examples = [
      { sentence: sentence("recorded", 2), matchedForms: [recorded] },
      { sentence: sentence("long", 9), matchedForms: [silent] },
      { sentence: sentence("short", 5), matchedForms: [silent] },
    ];
    expect(pick(examples, [silent, recorded])?.sentence.id).toBe("short");
    expect(pick(examples, [recorded])?.sentence.id).toBe("recorded");
    expect(pick(examples, [silent, recorded], ["short"])?.sentence.id).toBe("long");
  });

  test("leaves out long sentences and forms of another series", () => {
    expect(
      pick([{ sentence: sentence("a", 15), matchedForms: [silent] }], [silent])
    ).not.toBeNull();
    expect(pick([{ sentence: sentence("a", 16), matchedForms: [silent] }], [silent])).toBeNull();
    expect(pick([{ sentence: sentence("a", 4), matchedForms: [silent] }], [recorded])).toBeNull();
    const both = pick([{ sentence: sentence("a", 4), matchedForms: [silent, recorded] }], [silent]);
    expect(both?.matchedForms).toEqual([silent]);
  });
});

test("colors a Serto form that stands against an Arabic question mark", () => {
  const segments = splitParadigmSentenceHighlight("ܡܶܢ ܟܳܥܰܘܕܰܬ؟", ["ܥܰܘܕܰܬ"], "serto", true);
  expect(segments.filter((s) => s.highlighted).map((s) => s.text)).toEqual(["ܟܳܥܰܘܕܰܬ"]);
});
