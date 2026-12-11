import {
  evaluateFreehandDrawing,
  evaluateGuidedProgress,
} from "../../../src/features/writing/engine/writingEvaluatorEngine";
import {
  buildLetterTarget,
  buildWordTarget,
} from "../../../src/features/writing/engine/writingTargetBuilder";
import { StrokePoint } from "../../../src/features/writing/model/writingTypes";

function jitterStroke(stroke: readonly StrokePoint[], offset = 0.03): StrokePoint[] {
  return stroke.map((p, idx) => ({
    x: p.x + (idx % 2 === 0 ? offset : -offset),
    y: p.y + (idx % 2 === 0 ? -offset : offset),
  }));
}

describe("writingEvaluatorEngine", () => {
  it("tracks guided RTL checkpoint progress and flags reversed LTR starts", () => {
    const beth = buildLetterTarget("ܒ")!;
    const refStroke = beth.skeletonStrokes[0];

    const forward = evaluateGuidedProgress(refStroke, refStroke);
    expect(forward.completed).toBe(true);
    expect(forward.wrongDirection).toBe(false);
    expect(forward.progress).toBeGreaterThanOrEqual(0.88);

    const reversed = evaluateGuidedProgress([...refStroke].reverse(), refStroke);
    expect(reversed.completed).toBe(false);
    expect(reversed.wrongDirection).toBe(true);
  });

  it("scores accurate freehand RTL letter drawings as passing and penalizes reversed LTR", () => {
    const beth = buildLetterTarget("ܒ")!;
    const ref = beth.skeletonStrokes[0];

    const goodResult = evaluateFreehandDrawing([jitterStroke(ref, 0.02)], beth);
    expect(goodResult.tier).toBe("pass");
    expect(goodResult.totalScore).toBeGreaterThanOrEqual(75);

    const reversedResult = evaluateFreehandDrawing([[...ref].reverse()], beth);
    expect(reversedResult.tier).toBe("retry");
    expect(reversedResult.feedbackCode).toBe("wrong_direction");
  });

  it("distinguishes Dolath (dot below) from Rish (dot above)", () => {
    const dolath = buildLetterTarget("ܕ")!;
    const refSkel = dolath.skeletonStrokes[0];

    // Dot placed correctly below baseline -> pass
    const correctDolath = evaluateFreehandDrawing(
      [jitterStroke(refSkel, 0.02), [{ x: -0.4, y: 0.36 }]],
      dolath
    );
    expect(correctDolath.tier).toBe("pass");

    // Dot placed above baseline (like Rish) -> rejected with diacritic_wrong_side
    const dotAbove = evaluateFreehandDrawing(
      [jitterStroke(refSkel, 0.02), [{ x: -0.4, y: -0.82 }]],
      dolath
    );
    expect(dotAbove.tier).toBe("retry");
    expect(dotAbove.feedbackCode).toBe("diacritic_wrong_side");

    // Missing dot -> cannot pass
    const missingDot = evaluateFreehandDrawing([jitterStroke(refSkel, 0.02)], dolath);
    expect(missingDot.tier).not.toBe("pass");
    expect(missingDot.feedbackCode).toBe("missing_diacritic");
  });

  it("evaluates multi-chunk connected Serto words with the same shared engine", () => {
    const wordTarget = buildWordTarget("ܐܰܒܳܐ")!;
    const userStrokes = [
      ...wordTarget.skeletonStrokes.map((s) => jitterStroke(s, 0.02)),
      ...wordTarget.diacritics.map((d) => [{ x: d.anchor.x, y: d.anchor.y }]),
    ];

    const result = evaluateFreehandDrawing(userStrokes, wordTarget);
    expect(result.tier).toBe("pass");
    expect(result.totalScore).toBeGreaterThanOrEqual(75);
  });
});
