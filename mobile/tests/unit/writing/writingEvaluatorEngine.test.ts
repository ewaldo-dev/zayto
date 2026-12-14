import {
  evaluateDrawing,
  isPointNearTarget,
} from "../../../src/features/writing/engine/writingEvaluatorEngine";
import {
  buildLetterTarget,
  buildWordTarget,
} from "../../../src/features/writing/engine/writingTargetBuilder";
import { StrokePoint } from "../../../src/features/writing/model/writingTypes";

describe("writingEvaluatorEngine", () => {
  it("reports live on-glyph proximity for guided stroke coloring", () => {
    const beth = buildLetterTarget("ܒ")!;
    const onGlyph = beth.bodyPoints[0];
    expect(isPointNearTarget({ x: onGlyph.x, y: onGlyph.y }, beth)).toBe(true);
    expect(isPointNearTarget({ x: onGlyph.x + 0.8, y: onGlyph.y + 0.8 }, beth)).toBe(false);
  });

  it("distinguishes Dolath (dot below) from Rish (dot above) regardless of stroke order", () => {
    const dolath = buildLetterTarget("ܕ")!;
    const bodyStroke: StrokePoint[] = [
      { x: -0.2, y: -0.23 },
      { x: -0.14, y: -0.06 },
      { x: -0.22, y: 0.09 },
    ];

    // Dot drawn before OR after body below baseline -> pass
    const dotAfter = evaluateDrawing([bodyStroke, [{ x: -0.19, y: 0.26 }]], dolath, {
      stage: "freehand",
    });
    const dotBefore = evaluateDrawing([[{ x: -0.19, y: 0.26 }], bodyStroke], dolath, {
      stage: "freehand",
    });
    expect(dotAfter.tier).toBe("pass");
    expect(dotBefore.tier).toBe("pass");

    // Dot placed above baseline (like Rish) -> rejected
    const dotAbove = evaluateDrawing([bodyStroke, [{ x: -0.17, y: -0.42 }]], dolath, {
      stage: "freehand",
    });
    expect(dotAbove.tier).toBe("retry");
    expect(dotAbove.feedbackCode).toBe("diacritic_wrong_side");

    // Missing dot -> cannot pass
    const missingDot = evaluateDrawing([bodyStroke], dolath, { stage: "freehand" });
    expect(missingDot.tier).not.toBe("pass");
    expect(missingDot.feedbackCode).toBe("missing_diacritic");
  });

  it("evaluates multi-chunk connected Serto words with the same shared shape engine", () => {
    const word = buildWordTarget("ܕܰܪ")!;
    // Two compact strokes over Dolath and Rish + 2 inherent dots + Pthoho mark above
    const dolathStroke: StrokePoint[] = [
      { x: -0.19, y: -0.24 },
      { x: -0.14, y: -0.05 },
      { x: -0.22, y: 0.09 },
    ];
    const rishOffset = word.outlinePaths[2].offsetX;
    const rishStroke: StrokePoint[] = [
      { x: rishOffset - 0.19, y: -0.24 },
      { x: rishOffset - 0.14, y: -0.05 },
      { x: rishOffset - 0.22, y: 0.09 },
    ];
    const marks: StrokePoint[][] = word.diacritics.map((d) => [{ x: d.anchor.x, y: d.anchor.y }]);

    const res = evaluateDrawing([dolathStroke, rishStroke, ...marks], word, { stage: "guided" });
    expect(res.tier).toBe("pass");
    expect(res.totalScore).toBeGreaterThanOrEqual(85);
  });

  describe("coloring in thick glyph regions (Rish, Dolath, Shin, Mim)", () => {
    it("passes neatly coloring in Rish teardrop and dot in 1 stroke or multiple strokes", () => {
      const rish = buildLetterTarget("ܪ")!;

      // Dense back-and-forth single-stroke fill inside Rish's teardrop + shaded oval dot
      const rishDenseFill: StrokePoint[] = [
        { x: -0.22, y: -0.25 },
        { x: -0.14, y: -0.22 },
        { x: -0.24, y: -0.16 },
        { x: -0.11, y: -0.13 },
        { x: -0.24, y: -0.09 },
        { x: -0.12, y: -0.05 },
        { x: -0.22, y: -0.02 },
        { x: -0.15, y: 0.03 },
        { x: -0.22, y: 0.09 },
        { x: -0.16, y: -0.18 },
        { x: -0.21, y: -0.08 },
      ];
      const rishShadedDot: StrokePoint[] = [
        { x: -0.18, y: -0.45 },
        { x: -0.15, y: -0.41 },
        { x: -0.19, y: -0.39 },
        { x: -0.17, y: -0.44 },
      ];

      const denseGuided = evaluateDrawing([rishDenseFill, rishShadedDot], rish, {
        stage: "guided",
      });
      const denseFreehand = evaluateDrawing([rishDenseFill, rishShadedDot], rish, {
        stage: "freehand",
      });
      expect(denseGuided.tier).toBe("pass");
      expect(denseGuided.totalScore).toBeGreaterThanOrEqual(85);
      expect(denseFreehand.tier).toBe("pass");
      expect(denseFreehand.totalScore).toBeGreaterThanOrEqual(85);

      // Multi-stroke (3 overlapping strokes) shading inside Rish's bulb + shaded dot
      const rishMultiStroke: StrokePoint[][] = [
        [
          { x: -0.22, y: -0.24 },
          { x: -0.12, y: -0.14 },
          { x: -0.16, y: -0.02 },
          { x: -0.23, y: 0.1 },
        ],
        [
          { x: -0.24, y: -0.17 },
          { x: -0.16, y: -0.15 },
          { x: -0.23, y: -0.09 },
          { x: -0.13, y: -0.07 },
        ],
        [
          { x: -0.2, y: -0.22 },
          { x: -0.19, y: -0.06 },
        ],
        rishShadedDot,
      ];
      const multiGuided = evaluateDrawing(rishMultiStroke, rish, { stage: "guided" });
      expect(multiGuided.tier).toBe("pass");
      expect(multiGuided.totalScore).toBeGreaterThanOrEqual(85);
    });

    it("passes neatly coloring in Dolath bulb and Shin thick triangular crown", () => {
      const dolath = buildLetterTarget("ܕ")!;
      const dolathFill: StrokePoint[][] = [
        [
          { x: -0.22, y: -0.24 },
          { x: -0.11, y: -0.16 },
          { x: -0.23, y: -0.12 },
          { x: -0.12, y: -0.05 },
          { x: -0.21, y: 0.02 },
          { x: -0.23, y: 0.1 },
        ],
        [
          { x: -0.2, y: 0.24 },
          { x: -0.17, y: 0.27 },
          { x: -0.2, y: 0.28 },
        ],
      ];
      expect(evaluateDrawing(dolathFill, dolath, { stage: "guided" }).tier).toBe("pass");
      expect(evaluateDrawing(dolathFill, dolath, { stage: "freehand" }).tier).toBe("pass");

      const shin = buildLetterTarget("ܫ")!;
      const shinFilledCrown: StrokePoint[][] = [
        [
          { x: -0.09, y: -0.05 },
          { x: -0.24, y: -0.14 },
          { x: -0.36, y: -0.25 },
          { x: -0.32, y: -0.12 },
          { x: -0.42, y: -0.2 },
          { x: -0.4, y: -0.08 },
          { x: -0.46, y: -0.08 },
          { x: -0.62, y: -0.06 },
          { x: -0.71, y: -0.19 },
        ],
      ];
      expect(evaluateDrawing(shinFilledCrown, shin, { stage: "guided" }).tier).toBe("pass");
      expect(evaluateDrawing(shinFilledCrown, shin, { stage: "freehand" }).tier).toBe("pass");
    });

    it("still rejects messy scribbling that spills outside Rish", () => {
      const rish = buildLetterTarget("ܪ")!;
      const outsideScribble: StrokePoint[][] = [
        [
          { x: -0.55, y: -0.4 },
          { x: 0.25, y: -0.35 },
          { x: -0.55, y: -0.1 },
          { x: 0.25, y: 0.05 },
          { x: -0.55, y: 0.25 },
          { x: 0.25, y: 0.3 },
        ],
        [{ x: -0.17, y: -0.42 }],
      ];
      const res = evaluateDrawing(outsideScribble, rish, { stage: "guided" });
      expect(res.tier).toBe("retry");
      expect(res.totalScore).toBeLessThan(50);
    });

    it("uses word-appropriate feedback for unexpected diacritics on words", () => {
      // Single-chunk connected word (Beth + Olaph) with no diacritics
      const word = buildWordTarget("ܒܐ")!;
      const remaining = word.bodyPoints.map((p) => ({ x: p.x, y: p.y }));
      remaining.sort((a, b) => b.x - a.x);
      const bodyStroke: StrokePoint[] = [remaining.shift()!];
      while (remaining.length > 0) {
        const last = bodyStroke[bodyStroke.length - 1];
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < remaining.length; i += 1) {
          const d = Math.hypot(remaining[i].x - last.x, remaining[i].y - last.y);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        bodyStroke.push(remaining.splice(bestIdx, 1)[0]);
      }
      const strayDot: StrokePoint[] = [{ x: word.bodyBox.minX + 0.1, y: word.bodyBox.minY - 0.35 }];
      const res = evaluateDrawing([bodyStroke, strayDot], word, { stage: "guided" });
      expect(res.feedbackCode).toBe("unexpected_diacritic");
      expect(res.feedbackNl).toContain("Dit woord");
    });

    it("classifies a diacritic above a short consonant next to a tall ascender locally", () => {
      // Olaph (tall ascender) + Rish (baseline consonant with dot above)
      const word = buildWordTarget("ܐܪ")!;
      expect(word.diacritics.length).toBe(1);
      const rishDot = word.diacritics[0];
      const bodyStroke: StrokePoint[] = word.bodyPoints.map((p) => ({ x: p.x, y: p.y }));
      const dotStroke: StrokePoint[] = [
        { x: rishDot.anchor.x, y: rishDot.anchor.y },
        { x: rishDot.anchor.x + 0.01, y: rishDot.anchor.y },
      ];
      const res = evaluateDrawing([bodyStroke, dotStroke], word, { stage: "guided" });
      expect(res.feedbackCode).not.toBe("diacritic_wrong_side");
      expect(res.diacriticScore).toBe(100);
      expect(res.missedDiacritics).toEqual([]);
    });

    it("returns missedDiacritics and specific Dutch tip when vowel marks are omitted", () => {
      const word = buildWordTarget("ܫܠܳܡܳܐ")!;
      expect(word.diacritics.length).toBeGreaterThanOrEqual(2);
      const bodyStroke: StrokePoint[] = word.bodyPoints.map((p) => ({ x: p.x, y: p.y }));
      const res = evaluateDrawing([bodyStroke], word, { stage: "guided" });
      expect(res.feedbackCode).toBe("missing_diacritic");
      expect(res.missedDiacritics?.length).toBe(word.diacritics.length);
      expect(res.feedbackNl).toContain("klinkerteken");
    });

    it("identifies missedBodyRegion when the left end of a word is omitted", () => {
      const word = buildWordTarget("ܫܠܡܐ")!;
      const cutoffX = word.bodyBox.minX + word.bodyBox.width * 0.35;
      const rightAndMiddlePoints = word.bodyPoints
        .filter((p) => p.x >= cutoffX)
        .map((p) => ({ x: p.x, y: p.y }));
      const res = evaluateDrawing([rightAndMiddlePoints], word, { stage: "guided" });
      expect(res.missedBodyRegion).toBe("left");
      expect(res.feedbackNl).toContain("einde van het woord");
    });
  });
});
