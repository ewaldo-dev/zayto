import {
  alignParagraphSentences,
  buildOfflineWordAudioIndex,
  findOfflineAudioForGlossary,
  parseLatinFootnoteTokens,
  parseSertoFootnoteTokens,
} from "../../../src/features/reading/model/readingTextModel";
import type { ReadingGlossaryItem, ReadingParagraphItem } from "../../../src/core/db/repositories";
import type { WordRow } from "../../../src/db/schema";

describe("readingTextModel", () => {
  const glossary: ReadingGlossaryItem[] = [
    { num: 1, suraytLat: "cayšiwa", suraytSerto: "ܥܰܝܫܝܘܰܐ", translationNl: "woonde, leefde" },
    { num: 2, suraytLat: "cwone", suraytSerto: "ܥܘܳܢܶܐ", translationNl: "schapen" },
  ];
  const glossaryMap = new Map(glossary.map((g) => [g.num, g]));

  it("parses inline [[fn:N]] markers into glossed tokens and strips unmatched numbers", () => {
    const result = parseLatinFootnoteTokens(
      "Bë ḥḏo qriṯo cayšiwa[[fn:1]] w cwone[[fn:2]] hul[[fn:99]].",
      glossaryMap
    );

    const glossed = result.tokens.filter((t) => t.footnoteNum !== null);
    expect(glossed).toEqual([
      { text: "cayšiwa", footnoteNum: 1 },
      { text: "cwone", footnoteNum: 2 },
    ]);
    expect(result.footnoteNums).toEqual([1, 2]);
    expect(result.tokens.map((t) => t.text).join("")).not.toContain("[[fn:");
    expect(result.tokens.map((t) => t.text).join("")).not.toContain("99");
  });

  it("aligns matching sentence counts into compact Serto + Latin pairs", () => {
    const para: ReadingParagraphItem = {
      serto: "ܥܰܝܫܝܘܰܐ ܒܩܪܝܬ݂ܐ. ܟܷܬܘܰܠܠܶܗ ܥܘܳܢܶܐ.",
      latin: "Cayšiwa b qriṯo. Këtwalle cwone.",
      latinMarked: "Cayšiwa[[fn:1]] b qriṯo. Këtwalle cwone[[fn:2]].",
      nl: "Ze woonden in een dorp. Ze hadden schapen.",
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: false,
    };

    const pairs = alignParagraphSentences(para, glossaryMap);
    expect(pairs).toHaveLength(2);
    expect(pairs[0].footnoteNums).toEqual([1]);
    expect(pairs[1].footnoteNums).toEqual([2]);
  });

  it("matches glossary lemmas to offline dictionary word audio", () => {
    const words = [
      {
        id: "w_cwone",
        suraytLat: "ac cwone",
        suraytLatSearch: "ac cwone",
        audioUrl: "https://textbook.surayt.com/audio/cwone.mp3",
        audioAltUrl: null,
      } as WordRow,
    ];
    const index = buildOfflineWordAudioIndex(words);
    const match = findOfflineAudioForGlossary(glossary[1], index);
    expect(match).not.toBeNull();
    expect(match?.wordId).toBe("w_cwone");
  });

  it("parses Serto [[fn:N]] markers into interactive Serto runs and aligns sentencesNl", () => {
    const sertoResult = parseSertoFootnoteTokens(
      "ܥܰܝܫܝܘܰܐ[[fn:1]] ܒܩܪܝܬ݂ܐ. ܟܷܬܘܰܠܠܶܗ ܥܘܳܢܶܐ[[fn:2]] ܘܐܰܙܙܶܗ[[fn:99]].",
      glossaryMap
    );
    expect(sertoResult.footnoteNums).toEqual([1, 2]);
    expect(sertoResult.tokens.some((t) => t.text === "ܥܰܝܫܝܘܰܐ" && t.footnoteNum === 1)).toBe(true);
    expect(sertoResult.tokens.some((t) => t.text === "ܥܘܳܢܶܐ" && t.footnoteNum === 2)).toBe(true);
    expect(sertoResult.tokens.map((t) => t.text).join("")).not.toContain("[[fn:");

    const para: ReadingParagraphItem = {
      serto: "ܥܰܝܫܝܘܰܐ ܒܩܪܝܬ݂ܐ. ܟܷܬܘܰܠܠܶܗ ܥܘܳܢܶܐ.",
      sertoMarked: "ܥܰܝܫܝܘܰܐ[[fn:1]] ܒܩܪܝܬ݂ܐ. ܟܷܬܘܰܠܠܶܗ ܥܘܳܢܶܐ[[fn:2]].",
      latin: "Cayšiwa b qriṯo. Këtwalle cwone.",
      latinMarked: "Cayšiwa[[fn:1]] b qriṯo. Këtwalle cwone[[fn:2]].",
      nl: "Ze woonden in een dorp. Ze hadden schapen.",
      sentencesNl: ["Ze woonden in een dorp.", "Ze hadden schapen."],
      audioUrl: "https://textbook.surayt.com/files/29768.mp3",
      audioAltUrl: null,
      audioVerified: true,
    };

    const pairs = alignParagraphSentences(para, glossaryMap);
    expect(pairs).toHaveLength(2);
    expect(pairs[0].nl).toBe("Ze woonden in een dorp.");
    expect(pairs[1].nl).toBe("Ze hadden schapen.");
    expect(pairs[0].sertoTokens.some((t) => t.footnoteNum === 1)).toBe(true);
    expect(pairs[1].sertoTokens.some((t) => t.footnoteNum === 2)).toBe(true);
  });
});
