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
});
