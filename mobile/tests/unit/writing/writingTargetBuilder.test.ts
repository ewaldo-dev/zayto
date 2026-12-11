import {
  buildLetterTarget,
  buildWordTarget,
} from "../../../src/features/writing/engine/writingTargetBuilder";

describe("writingTargetBuilder", () => {
  it("builds a single letter target with inherent diacritics for Dolath and Rish", () => {
    const dolath = buildLetterTarget("ܕ");
    const rish = buildLetterTarget("ܪ");

    expect(dolath).not.toBeNull();
    expect(rish).not.toBeNull();
    expect(dolath?.kind).toBe("letter");
    expect(dolath?.outlinePaths).toHaveLength(1);
    expect(dolath?.outlinePaths[0].d.startsWith("M")).toBe(true);
    expect(dolath?.skeletonStrokes).toHaveLength(1);
    expect(dolath?.diacritics).toHaveLength(1);
    expect(dolath?.diacritics[0].placement).toBe("below");
    expect(rish?.diacritics).toHaveLength(1);
    expect(rish?.diacritics[0].placement).toBe("above");
  });

  it("stitches joined Serto letters into one continuous RTL skeleton chunk", () => {
    // ܫܠܡܐ (Shlomo: Shin -> Lamadh -> Mim -> Olaph all join into 1 continuous chunk)
    const target = buildWordTarget("ܫܠܳܡܳܐ");
    expect(target).not.toBeNull();
    expect(target?.kind).toBe("word");
    // 4 consonant outlines + 2 Zqofo vowel outlines
    expect(target?.outlinePaths).toHaveLength(6);
    expect(target?.skeletonStrokes).toHaveLength(1);
    // Two Zqofo vowels attached
    expect(target?.diacritics).toHaveLength(2);
    expect(target?.diacritics.every((d) => d.placement === "above")).toBe(true);
  });

  it("splits skeleton chunks after right-join-only letters like Olaph and Dolath", () => {
    // ܐܰܒܳܐ (Abo: Olaph breaks after itself -> Beth+Olaph join -> 2 skeleton chunks)
    const target = buildWordTarget("ܐܰܒܳܐ");
    expect(target).not.toBeNull();
    expect(target?.skeletonStrokes).toHaveLength(2);
    // First chunk (Olaph) starts further right than second chunk (Beth+Olaph)
    const firstStartX = target!.skeletonStrokes[0][0].x;
    const secondStartX = target!.skeletonStrokes[1][0].x;
    expect(firstStartX).toBeGreaterThan(secondStartX);
  });

  it("allows omitting Zow'e vowels while preserving inherent consonant dots", () => {
    const target = buildWordTarget("ܕܰܪ", { includeVowels: false });
    expect(target).not.toBeNull();
    // Dolath dot below + Rish dot above remain even when Zow'e are disabled
    expect(target?.diacritics).toHaveLength(2);
    expect(target?.diacritics.map((d) => d.placement)).toEqual(["below", "above"]);
  });
});
