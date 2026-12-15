import { isWordWritable } from "../../../src/engine/lessonSession";
import {
  buildLetterTarget,
  buildWordTarget,
  normalizeContextualFormForCodePoint,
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

  it("always includes Zow'e vowels alongside inherent dots and consonant modifiers", () => {
    const target = buildWordTarget("ܕܰܪ");
    expect(target).not.toBeNull();
    expect(target?.expectedChunkCount).toBe(2);
    expect(target?.diacritics).toHaveLength(3);
    expect(target?.diacritics.map((d) => d.kind)).toEqual(["dot", "vowel_mark", "dot"]);
    expect(target?.diacritics.map((d) => d.placement)).toEqual(["below", "above", "above"]);

    // Word with Fe-p (ܦ݁) + Pthoho vowel + Beth-v (ܒ݂) keeps both consonant modifiers and vowels
    const variantWord = buildWordTarget("ܦ݁ܰܒ݂");
    expect(variantWord).not.toBeNull();
    expect(variantWord?.diacritics).toHaveLength(3);
    expect(variantWord?.diacritics.map((d) => d.kind)).toEqual(["dot", "vowel_mark", "dot"]);
    expect(variantWord?.diacritics.map((d) => d.placement)).toEqual(["above", "above", "below"]);
  });

  it("builds all 9 alternative sound-variant letters with outlines, display marks, and diacritics", () => {
    const variants: readonly {
      glyph: string;
      base: string;
      expectedDiacritics: number;
      expectedKind: "dot" | "tilde";
      expectedPlacement: "above" | "below";
    }[] = [
      {
        glyph: "ܒ݂",
        base: "ܒ",
        expectedDiacritics: 1,
        expectedKind: "dot",
        expectedPlacement: "below",
      },
      {
        glyph: "ܓܼ",
        base: "ܓ",
        expectedDiacritics: 1,
        expectedKind: "dot",
        expectedPlacement: "below",
      },
      {
        glyph: "ܔ",
        base: "ܓ",
        expectedDiacritics: 1,
        expectedKind: "dot",
        expectedPlacement: "below",
      },
      {
        glyph: "ܕ݂",
        base: "ܕ",
        expectedDiacritics: 2,
        expectedKind: "dot",
        expectedPlacement: "below",
      },
      {
        glyph: "ܙ̰",
        base: "ܙ",
        expectedDiacritics: 1,
        expectedKind: "tilde",
        expectedPlacement: "below",
      },
      {
        glyph: "ܟܼ",
        base: "ܟ",
        expectedDiacritics: 1,
        expectedKind: "dot",
        expectedPlacement: "below",
      },
      {
        glyph: "ܦ݁",
        base: "ܦ",
        expectedDiacritics: 1,
        expectedKind: "dot",
        expectedPlacement: "above",
      },
      {
        glyph: "ܫ̰",
        base: "ܫ",
        expectedDiacritics: 1,
        expectedKind: "tilde",
        expectedPlacement: "below",
      },
      {
        glyph: "ܬܼ",
        base: "ܬ",
        expectedDiacritics: 1,
        expectedKind: "dot",
        expectedPlacement: "below",
      },
    ];

    for (const v of variants) {
      const target = buildLetterTarget(v.glyph);
      const baseTarget = buildLetterTarget(v.base);
      expect(target).not.toBeNull();
      expect(baseTarget).not.toBeNull();
      expect(target?.id).not.toBe(baseTarget?.id);
      expect(target?.displaySerto).toBe(v.glyph);
      expect(target?.diacritics).toHaveLength(v.expectedDiacritics);
      expect(target?.diacritics[target.diacritics.length - 1].kind).toBe(v.expectedKind);
      expect(target?.diacritics[target.diacritics.length - 1].placement).toBe(v.expectedPlacement);
      if (v.glyph !== "ܔ") {
        // Combining-mark variants render consonant outline + mark SVG outline
        expect(target?.outlinePaths.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("updates outline, bodyPoints, mark anchors, and ZWJ display when switching contextual forms", () => {
    // Dual-joining variant Kof-x: all 4 forms exist with distinct outlines and shifted mark anchors
    const forms = ["isolated", "initial", "medial", "final"] as const;
    const targets = forms.map((form) => buildLetterTarget("ܟܼ", { form })!);
    const uniquePaths = new Set(targets.map((t) => t.outlinePaths[0].d));
    const uniqueIds = new Set(targets.map((t) => t.id));
    expect(uniquePaths.size).toBe(4);
    expect(uniqueIds.size).toBe(4);
    expect(targets[0].displaySerto).toBe("ܟܼ");
    expect(targets[1].displaySerto).toBe("ܟܼ\u200D");
    expect(targets[2].displaySerto).toBe("\u200Dܟܼ\u200D");
    expect(targets[3].displaySerto).toBe("\u200Dܟܼ");
    // Isolated Kof descends below baseline so its dot sits much lower than initial Kof
    expect(targets[0].diacritics[0].anchor.y).toBeGreaterThan(
      targets[1].diacritics[0].anchor.y + 0.1
    );

    // Right-join-only letters clamp initial -> isolated and medial -> final
    expect(normalizeContextualFormForCodePoint(0x0710, "initial")).toBe("isolated");
    expect(normalizeContextualFormForCodePoint(0x0710, "medial")).toBe("final");
    const olafMedial = buildLetterTarget("ܐ", { form: "medial" })!;
    const olafFinal = buildLetterTarget("ܐ", { form: "final" })!;
    const olafIso = buildLetterTarget("ܐ", { form: "isolated" })!;
    expect(olafMedial.id).toBe(olafFinal.id);
    expect(olafMedial.displaySerto).toBe("\u200Dܐ");
    expect(olafFinal.outlinePaths[0].d).not.toBe(olafIso.outlinePaths[0].d);

    const tawVariantInitial = buildLetterTarget("ܬܼ", { form: "initial" })!;
    const tawVariantIso = buildLetterTarget("ܬܼ", { form: "isolated" })!;
    expect(tawVariantInitial.id).toBe(tawVariantIso.id);
    expect(tawVariantInitial.displaySerto).toBe("ܬܼ");
  });

  it("excludes multi-word Serto phrases from single-word finger writing", () => {
    expect(isWordWritable({ suraytSerto: "ܫܠܳܡܐ" })).toBe(true);
    expect(isWordWritable({ suraytSerto: "ܐܷܫܡܝ ܐܰܦܪܶܡ ܝܐ" })).toBe(false);
    expect(isWordWritable({ suraytSerto: "ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ ܝܐ" })).toBe(false);
  });
});
