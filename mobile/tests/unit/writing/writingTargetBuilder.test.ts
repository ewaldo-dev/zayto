import {
  buildLetterTarget,
  buildWordTarget,
} from "../../../src/features/writing/engine/writingTargetBuilder";

describe("writingTargetBuilder", () => {
  it("builds a single letter target with exact SVG outline, body points, and inherent dots", () => {
    const dolath = buildLetterTarget("ܕ");
    const rish = buildLetterTarget("ܪ");

    expect(dolath).not.toBeNull();
    expect(rish).not.toBeNull();
    expect(dolath?.kind).toBe("letter");
    expect(dolath?.outlinePaths).toHaveLength(1);
    expect(dolath?.outlinePaths[0].d.startsWith("M")).toBe(true);
    expect(dolath?.bodyPoints.length).toBeGreaterThanOrEqual(8);
    expect(dolath?.expectedChunkCount).toBe(1);
    expect(dolath?.diacritics).toHaveLength(1);
    expect(dolath?.diacritics[0].placement).toBe("below");
    expect(rish?.diacritics).toHaveLength(1);
    expect(rish?.diacritics[0].placement).toBe("above");
  });

  it("composes joined Serto words into 1 expected chunk with exact consonant and vowel outlines", () => {
    // ܫܠܳܡܳܐ (Shlomo: Shin -> Lamadh -> Mim -> Olaph all join into 1 chunk)
    const target = buildWordTarget("ܫܠܳܡܳܐ");
    expect(target).not.toBeNull();
    expect(target?.kind).toBe("word");
    expect(target?.outlinePaths).toHaveLength(6);
    expect(target?.expectedChunkCount).toBe(1);
    expect(target?.diacritics).toHaveLength(2);
    expect(target?.diacritics.every((d) => d.placement === "above")).toBe(true);
  });

  it("counts separate chunks after right-join-only letters like Olaph and Dolath", () => {
    // ܐܰܒܳܐ (Abo: Olaph breaks after itself -> Beth+Olaph join -> 2 expected chunks)
    const target = buildWordTarget("ܐܰܒܳܐ");
    expect(target).not.toBeNull();
    expect(target?.expectedChunkCount).toBe(2);
    // Rightmost outline (initial Olaph) sits further right than leftmost outline (final Olaph)
    expect(target!.outlinePaths[0].offsetX).toBeGreaterThan(
      target!.outlinePaths[target!.outlinePaths.length - 1].offsetX
    );
  });

  it("allows omitting Zow'e vowels while preserving inherent consonant dots", () => {
    const target = buildWordTarget("ܕܰܪ", { includeVowels: false });
    expect(target).not.toBeNull();
    expect(target?.expectedChunkCount).toBe(2);
    expect(target?.diacritics).toHaveLength(2);
    expect(target?.diacritics.map((d) => d.placement)).toEqual(["below", "above"]);
  });
});
