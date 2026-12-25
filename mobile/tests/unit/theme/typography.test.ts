import {
  countVisibleBaseChars,
  preventOrphanWrap,
  resolveAdaptiveVariant,
} from "../../../src/theme/typography";

const NBSP = "\u00A0";

describe("countVisibleBaseChars", () => {
  test("ignores Syriac Zow'e combining marks and thin spaces", () => {
    expect(countVisibleBaseChars("\u2009ܫܠܳܡܳܐ\u2009")).toBe(4);
    expect(countVisibleBaseChars("ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ ܝܐ")).toBe(16);
  });

  test("handles empty and nullish inputs", () => {
    expect(countVisibleBaseChars("")).toBe(0);
    expect(countVisibleBaseChars(null)).toBe(0);
    expect(countVisibleBaseChars(undefined)).toBe(0);
  });
});

describe("resolveAdaptiveVariant", () => {
  test("keeps hero for short single words", () => {
    expect(resolveAdaptiveVariant("hero", { serto: "ܫܠܳܡܳܐ", latin: "shlomo" })).toBe("hero");
  });

  test("steps down hero to 2xl for Haṯe i aṯtayḏi yo", () => {
    expect(
      resolveAdaptiveVariant("hero", {
        serto: "ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ ܝܐ",
        latin: "Haṯe i aṯtayḏi yo",
      })
    ).toBe("2xl");
  });

  test("steps down hero to xl for medium clauses and lg for long sentences", () => {
    expect(
      resolveAdaptiveVariant("hero", {
        serto: "ܟܘܠ ܡܶܕܶܐ ܛܰܘܘܐ ܝܐ ܒܰܝܬܐ ܕܝܕܝ",
        latin: "kul mede ṭawwo yo bayto didi",
      })
    ).toBe("xl");

    expect(
      resolveAdaptiveVariant("hero", {
        serto: "ܟܳܡܰܚܬܷܢܢܶܗ ܐܰܛ ܛܰܝܪܶܐ ܟܳܡܰܚܬܷܢܢܶܗ ܒܰܩ ܩܠܘܒܝܶܐ",
        latin: "komaḥtënne - aṭ ṭayre komaḥtënne baq qlubye - komaḥtënne u calofo baq qlubye",
      })
    ).toBe("lg");
  });

  test("measures only the visible script according to mode", () => {
    expect(
      resolveAdaptiveVariant("hero", {
        serto: "ܫܠܳܡܳܐ",
        latin: "a very long hidden latin transliteration string that exceeds thirty eight chars",
        mode: "serto_only",
      })
    ).toBe("hero");

    expect(
      resolveAdaptiveVariant("hero", {
        serto: "ܟܳܡܰܚܬܷܢܢܶܗ ܐܰܛ ܛܰܝܪܶܐ ܟܳܡܰܚܬܷܢܢܶܗ ܒܰܩ ܩܠܘܒܝܶܐ",
        latin: "shlomo",
        mode: "latin_only",
      })
    ).toBe("hero");
  });

  test("clamps Serto to lg floor while allowing latin_only to reach md", () => {
    expect(
      resolveAdaptiveVariant("xl", {
        serto: "ܟܳܡܰܚܬܷܢܢܶܗ ܐܰܛ ܛܰܝܪܶܐ ܟܳܡܰܚܬܷܢܢܶܗ ܒܰܩ ܩܠܘܒܝܶܐ",
        latin: "long sentence",
        mode: "dual",
      })
    ).toBe("lg");

    expect(
      resolveAdaptiveVariant("xl", {
        latin: "a very long latin sentence that definitely goes beyond thirty eight chars",
        mode: "latin_only",
      })
    ).toBe("md");
  });
});

describe("preventOrphanWrap", () => {
  test("joins short final pair with NBSP for 3+ word Serto, Latin, and Dutch phrases", () => {
    expect(preventOrphanWrap("ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ ܝܐ")).toBe(`ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ${NBSP}ܝܐ`);
    expect(preventOrphanWrap("Haṯe i aṯtayḏi yo")).toBe(`Haṯe i aṯtayḏi${NBSP}yo`);
    expect(preventOrphanWrap("Dit is mijn vrouw.")).toBe(`Dit is mijn${NBSP}vrouw.`);
  });

  test("leaves 1-word and 2-word strings untouched", () => {
    expect(preventOrphanWrap("Shlomo")).toBe("Shlomo");
    expect(preventOrphanWrap("Tawdi sagi")).toBe("Tawdi sagi");
  });

  test("does not glue a long penultimate word to a short final word (overflow guard)", () => {
    const longPair = "Een onwaarschijnlijk-langwoord yo";
    expect(preventOrphanWrap(longPair)).toBe(longPair);
  });

  test("preserves explicit newline breaks and processes each line independently", () => {
    const multiLine = "Eerste regel met een kort\nTweede regel ook met eind";
    expect(preventOrphanWrap(multiLine)).toBe(
      `Eerste regel met een${NBSP}kort\nTweede regel ook met${NBSP}eind`
    );
  });
});
