import {
  createCanvasTransform,
  resampleStroke,
  screenToTarget,
  targetToScreen,
} from "../../../src/features/writing/engine/strokeGeometry";
import { evaluateDrawing } from "../../../src/features/writing/engine/writingEvaluatorEngine";
import {
  buildLetterTarget,
  buildWordTarget,
} from "../../../src/features/writing/engine/writingTargetBuilder";
import {
  StrokePoint,
  WritingStage,
  WritingTarget,
} from "../../../src/features/writing/model/writingTypes";

const CANVAS_W = 360;
const CANVAS_H = 270;

/**
 * Simulates the full canvas pipeline: converts raw touch pixel coordinates through
 * WritingCanvas's exact transform and evaluates them against the WritingTarget.
 */
function evaluateCanvasPixels(
  pixelStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage
) {
  const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);
  const mapped = pixelStrokes.map((s) => s.map((p) => screenToTarget(p, transform)));
  return evaluateDrawing(mapped, target, { stage });
}

function targetToCanvasPixels(
  target: WritingTarget,
  opts: {
    dxPx?: number;
    dyPx?: number;
    scale?: number;
    jitterPx?: number;
    reverse?: boolean;
    keepFraction?: number;
  } = {}
): StrokePoint[][] {
  const { dxPx = 0, dyPx = 0, scale = 1, jitterPx = 0, reverse = false, keepFraction = 1 } = opts;
  const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);

  const rawPixelStrokes = [
    ...target.skeletonStrokes.map((s) =>
      resampleStroke(s, 36).map((p) => targetToScreen(p, transform))
    ),
    ...target.diacritics.map((d) =>
      d.kind === "dot"
        ? [targetToScreen(d.anchor, transform)]
        : resampleStroke(d.strokes[0], 14).map((p) => targetToScreen(p, transform))
    ),
  ];

  // Center of all reference pixels for realistic scaling
  const allPts = rawPixelStrokes.flat();
  const cx = allPts.reduce((acc, p) => acc + p.x, 0) / Math.max(allPts.length, 1);
  const cy = allPts.reduce((acc, p) => acc + p.y, 0) / Math.max(allPts.length, 1);

  return rawPixelStrokes.map((stroke, sIdx) => {
    const isSkel = sIdx < target.skeletonStrokes.length;
    let pts = stroke;
    if (isSkel && keepFraction < 1) {
      pts = pts.slice(0, Math.max(2, Math.floor(pts.length * keepFraction)));
    }
    if (isSkel && reverse) {
      pts = [...pts].reverse();
    }
    return pts.map((p, idx) => {
      const jx = jitterPx > 0 ? Math.sin(idx * 1.9 + sIdx) * jitterPx : 0;
      const jy = jitterPx > 0 ? Math.cos(idx * 2.3 + sIdx) * jitterPx : 0;
      return {
        x: cx + (p.x - cx) * scale + dxPx + jx,
        y: cy + (p.y - cy) * scale + dyPx + jy,
      };
    });
  });
}

/** Builds a smiley face in pixel space (reproduces the real user bug screenshot). */
function makeSmileyPixels(originX: number, originY: number, size: number): StrokePoint[][] {
  const leftEye: StrokePoint[] = [
    { x: originX, y: originY },
    { x: originX, y: originY + size * 0.28 },
  ];
  const rightEye: StrokePoint[] = [
    { x: originX + size * 0.35, y: originY - size * 0.04 },
    { x: originX + size * 0.32, y: originY + size * 0.26 },
  ];
  const smile: StrokePoint[] = [];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    const angle = Math.PI * (1 - t); // U-curve
    smile.push({
      x: originX + size * 0.18 + Math.cos(angle) * size * 0.28,
      y: originY + size * 0.52 + Math.sin(angle) * size * 0.42,
    });
  }
  return [leftEye, rightEye, smile];
}

function makeCirclePixels(cx: number, cy: number, r: number): StrokePoint[][] {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= 32; i += 1) {
    const a = (i / 32) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return [pts];
}

function makeCanvasScribblePixels(): StrokePoint[][] {
  const pts: StrokePoint[] = [];
  for (let row = 0; row < 6; row += 1) {
    const y = 30 + row * 40;
    const leftToRight = row % 2 === 0;
    for (let step = 0; step <= 10; step += 1) {
      const frac = leftToRight ? step / 10 : 1 - step / 10;
      pts.push({ x: 25 + frac * (CANVAS_W - 50), y: y + (step % 2 === 0 ? -12 : 12) });
    }
  }
  return [pts];
}

describe("writingScoringE2E (canvas pixels -> score & pass/fail)", () => {
  const sampleLetters = ["ܐ", "ܒ", "ܓ", "ܕ", "ܘ", "ܠ", "ܡ", "ܪ", "ܫ", "ܬ"];
  const sampleWords = ["ܐܰܒܳܐ", "ܫܠܳܡܳܐ", "ܕܰܪ"];

  describe("1. Exact trace must always pass with high score (>= 90%)", () => {
    it.each(sampleLetters)("scores exact guided and freehand trace >= 90% for letter %s", (ch) => {
      const target = buildLetterTarget(ch)!;
      const exactPixels = targetToCanvasPixels(target);

      const guided = evaluateCanvasPixels(exactPixels, target, "guided");
      const freehand = evaluateCanvasPixels(exactPixels, target, "freehand");

      expect(guided.tier).toBe("pass");
      expect(guided.totalScore).toBeGreaterThanOrEqual(90);
      expect(freehand.tier).toBe("pass");
      expect(freehand.totalScore).toBeGreaterThanOrEqual(90);
    });

    it.each(sampleWords)("scores exact trace >= 90% for connected word %s", (word) => {
      const target = buildWordTarget(word)!;
      const exactPixels = targetToCanvasPixels(target);

      const guided = evaluateCanvasPixels(exactPixels, target, "guided");
      const freehand = evaluateCanvasPixels(exactPixels, target, "freehand");

      expect(guided.tier).toBe("pass");
      expect(guided.totalScore).toBeGreaterThanOrEqual(90);
      expect(freehand.tier).toBe("pass");
      expect(freehand.totalScore).toBeGreaterThanOrEqual(90);
    });
  });

  describe("2. Realistic human handwriting (jitter, slight shift/scale) must pass", () => {
    it("passes natural finger jitter in guided mode", () => {
      for (const ch of ["ܐ", "ܒ", "ܕ", "ܪ", "ܫ"]) {
        const target = buildLetterTarget(ch)!;
        const humanPixels = targetToCanvasPixels(target, {
          dxPx: 6,
          dyPx: -5,
          jitterPx: 5,
        });
        const result = evaluateCanvasPixels(humanPixels, target, "guided");
        expect(result.tier).toBe("pass");
        expect(result.totalScore).toBeGreaterThanOrEqual(75);
      }
    });

    it("passes shifted and resized natural handwriting in freehand mode (letters & words)", () => {
      const beth = buildLetterTarget("ܒ")!;
      const shiftedBeth = targetToCanvasPixels(beth, {
        dxPx: -48,
        dyPx: 14,
        scale: 0.78,
        jitterPx: 4,
      });
      const bethRes = evaluateCanvasPixels(shiftedBeth, beth, "freehand");
      expect(bethRes.tier).toBe("pass");
      expect(bethRes.totalScore).toBeGreaterThanOrEqual(75);

      const shlomo = buildWordTarget("ܫܠܳܡܳܐ")!;
      const shiftedWord = targetToCanvasPixels(shlomo, {
        dxPx: 18,
        dyPx: -12,
        scale: 0.85,
        jitterPx: 3,
      });
      const wordRes = evaluateCanvasPixels(shiftedWord, shlomo, "freehand");
      expect(wordRes.tier).toBe("pass");
      expect(wordRes.totalScore).toBeGreaterThanOrEqual(75);
    });
  });

  describe("3. Random scribbles, smiley, circle, line, full-canvas scribble, single dot MUST fail hard", () => {
    it("rejects the smiley face drawn on Olaf in BOTH guided and freehand modes", () => {
      const olaf = buildLetterTarget("ܐ")!;
      const smileyLeft = makeSmileyPixels(55, 60, 110);
      const smileyCentered = makeSmileyPixels(150, 75, 110);

      const guidedLeft = evaluateCanvasPixels(smileyLeft, olaf, "guided");
      const freehandLeft = evaluateCanvasPixels(smileyLeft, olaf, "freehand");
      const freehandCenter = evaluateCanvasPixels(smileyCentered, olaf, "freehand");

      expect(guidedLeft.tier).toBe("retry");
      expect(guidedLeft.totalScore).toBeLessThan(40);
      expect(freehandLeft.tier).toBe("retry");
      expect(freehandLeft.totalScore).toBeLessThan(50);
      expect(freehandCenter.tier).toBe("retry");
      expect(freehandCenter.totalScore).toBeLessThan(50);
    });

    it("rejects full-canvas scribbling, random horizontal line, circle, and single dot", () => {
      const olaf = buildLetterTarget("ܐ")!;
      const beth = buildLetterTarget("ܒ")!;
      const shlomo = buildWordTarget("ܫܠܳܡܳܐ")!;

      const scribble = makeCanvasScribblePixels();
      const horizontalLine: StrokePoint[][] = [
        [
          { x: 300, y: 150 },
          { x: 60, y: 150 },
        ],
      ];
      const circle = makeCirclePixels(180, 135, 70);
      const singleDot: StrokePoint[][] = [[{ x: 180, y: 135 }]];

      for (const target of [olaf, beth, shlomo]) {
        for (const stage of ["guided", "freehand"] as const) {
          const scribbleRes = evaluateCanvasPixels(scribble, target, stage);
          expect(scribbleRes.tier).toBe("retry");
          expect(scribbleRes.totalScore).toBeLessThan(45);

          const dotRes = evaluateCanvasPixels(singleDot, target, stage);
          expect(dotRes.tier).toBe("retry");
          expect(dotRes.totalScore).toBe(0);
        }
      }

      // Straight horizontal line must fail on tall vertical Olaf and multi-letter Shlomo
      expect(evaluateCanvasPixels(horizontalLine, olaf, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(horizontalLine, olaf, "freehand").totalScore).toBeLessThan(45);
      expect(evaluateCanvasPixels(horizontalLine, shlomo, "freehand").tier).toBe("retry");

      // Circle must fail on Olaf and Beth
      expect(evaluateCanvasPixels(circle, olaf, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(circle, olaf, "freehand").totalScore).toBeLessThan(50);
      expect(evaluateCanvasPixels(circle, beth, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(circle, beth, "freehand").totalScore).toBeLessThan(55);
    });
  });

  describe("4. Wrong letter (drawing letter A for target B) MUST fail", () => {
    const mismatchPairs: readonly [string, string][] = [
      ["ܒ", "ܐ"], // Beth drawn for Olaf
      ["ܐ", "ܒ"], // Olaf drawn for Beth
      ["ܓ", "ܘ"], // Gomal drawn for Waw
      ["ܘ", "ܫ"], // Waw drawn for Shin
      ["ܪ", "ܕ"], // Rish (dot above) drawn for Dolath (dot below)
      ["ܕ", "ܪ"], // Dolath (dot below) drawn for Rish (dot above)
      ["ܬ", "ܒ"], // Taw drawn for Beth
      ["ܡ", "ܠ"], // Mim drawn for Lamadh
    ];

    it.each(mismatchPairs)("fails when drawing %s for target %s", (drawnChar, targetChar) => {
      const drawnTarget = buildLetterTarget(drawnChar)!;
      const expectedTarget = buildLetterTarget(targetChar)!;
      const drawnPixels = targetToCanvasPixels(drawnTarget);

      const freehandRes = evaluateCanvasPixels(drawnPixels, expectedTarget, "freehand");
      expect(freehandRes.tier).not.toBe("pass");
      expect(freehandRes.totalScore).toBeLessThan(65);
    });
  });

  describe("5. Incomplete (half letter) and reversed direction MUST fail", () => {
    it("fails when only half of a letter or word is drawn", () => {
      for (const ch of ["ܒ", "ܐ", "ܫ"]) {
        const target = buildLetterTarget(ch)!;
        const halfPixels = targetToCanvasPixels(target, { keepFraction: 0.45 });
        const guidedRes = evaluateCanvasPixels(halfPixels, target, "guided");
        const freehandRes = evaluateCanvasPixels(halfPixels, target, "freehand");
        expect(guidedRes.tier).not.toBe("pass");
        expect(freehandRes.tier).not.toBe("pass");
      }

      const word = buildWordTarget("ܫܠܳܡܳܐ")!;
      const halfWord = targetToCanvasPixels(word, { keepFraction: 0.45 });
      expect(evaluateCanvasPixels(halfWord, word, "guided").tier).not.toBe("pass");
      expect(evaluateCanvasPixels(halfWord, word, "freehand").tier).not.toBe("pass");
    });

    it("fails with wrong_direction when drawn in reversed order", () => {
      for (const ch of ["ܐ", "ܒ", "ܠ", "ܫ"]) {
        const target = buildLetterTarget(ch)!;
        const reversed = targetToCanvasPixels(target, { reverse: true });
        const result = evaluateCanvasPixels(reversed, target, "freehand");
        expect(result.tier).toBe("retry");
        expect(result.feedbackCode).toBe("wrong_direction");
      }

      const word = buildWordTarget("ܫܠܳܡܳܐ")!;
      const reversedWord = targetToCanvasPixels(word, { reverse: true });
      const wordResult = evaluateCanvasPixels(reversedWord, word, "freehand");
      expect(wordResult.tier).toBe("retry");
      expect(wordResult.feedbackCode).toBe("wrong_direction");
    });
  });

  describe("6. Targeted regressions: thick/compact Serto letters (Shin, Dolath, Rish, Mim)", () => {
    function evalTargetStrokes(
      targetStrokes: readonly (readonly StrokePoint[])[],
      target: WritingTarget,
      stage: WritingStage
    ) {
      const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);
      const pixelStrokes = targetStrokes.map((s) =>
        (s.length >= 2 ? resampleStroke(s, 28) : s).map((p) => targetToScreen(p, transform))
      );
      return evaluateCanvasPixels(pixelStrokes, target, stage);
    }

    it("passes realistic single-line finger traces over Shin (isolated and initial)", () => {
      // Shin isolated: user draws right entry -> up into visible triangular crown -> down -> left hook
      const shinIso = buildLetterTarget("ܫ", { form: "isolated" })!;
      const shinIsoHuman: StrokePoint[][] = [
        [
          { x: -0.09, y: -0.05 },
          { x: -0.24, y: -0.14 },
          { x: -0.36, y: -0.25 },
          { x: -0.46, y: -0.08 },
          { x: -0.62, y: -0.06 },
          { x: -0.71, y: -0.19 },
        ],
      ];
      expect(evalTargetStrokes(shinIsoHuman, shinIso, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(shinIsoHuman, shinIso, "freehand").tier).toBe("pass");

      // Shin initial: user draws full visible glyph from right entry over peak to left baseline exit
      const shinInit = buildLetterTarget("ܫ", { form: "initial" })!;
      const shinInitHuman: StrokePoint[][] = [
        [
          { x: -0.09, y: -0.05 },
          { x: -0.26, y: -0.22 },
          { x: -0.39, y: -0.07 },
          { x: -0.61, y: -0.04 },
        ],
      ];
      expect(evalTargetStrokes(shinInitHuman, shinInit, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(shinInitHuman, shinInit, "freehand").tier).toBe("pass");
    });

    it("passes realistic full-height single-line finger traces + dot for Dolath and Rish", () => {
      // Real user traces from top of the visible teardrop bulb (-0.25) down to tail (+0.10) + dot
      const dolath = buildLetterTarget("ܕ", { form: "isolated" })!;
      const dolathHuman: StrokePoint[][] = [
        [
          { x: -0.22, y: -0.23 },
          { x: -0.11, y: -0.16 },
          { x: -0.13, y: -0.04 },
          { x: -0.23, y: 0.1 },
        ],
        [{ x: -0.18, y: 0.27 }],
      ];
      expect(evalTargetStrokes(dolathHuman, dolath, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(dolathHuman, dolath, "freehand").tier).toBe("pass");

      const rish = buildLetterTarget("ܪ", { form: "isolated" })!;
      const rishHuman: StrokePoint[][] = [
        [
          { x: -0.22, y: -0.23 },
          { x: -0.11, y: -0.16 },
          { x: -0.13, y: -0.04 },
          { x: -0.23, y: 0.1 },
        ],
        [{ x: -0.16, y: -0.43 }],
      ];
      expect(evalTargetStrokes(rishHuman, rish, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(rishHuman, rish, "freehand").tier).toBe("pass");

      // Also pass a rounded hook around the fat teardrop head + slightly offset dot
      const dolathCurvedHead: StrokePoint[][] = [
        [
          { x: -0.25, y: -0.14 },
          { x: -0.18, y: -0.25 },
          { x: -0.09, y: -0.14 },
          { x: -0.14, y: -0.01 },
          { x: -0.24, y: 0.1 },
        ],
        [{ x: -0.15, y: 0.25 }],
      ];
      expect(evalTargetStrokes(dolathCurvedHead, dolath, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(dolathCurvedHead, dolath, "freehand").tier).toBe("pass");

      // Cross-check: drawn Dolath MUST fail on Rish and drawn Rish MUST fail on Dolath
      const dolathOnRishGuided = evalTargetStrokes(dolathHuman, rish, "guided");
      const dolathOnRishFree = evalTargetStrokes(dolathHuman, rish, "freehand");
      expect(dolathOnRishGuided.tier).toBe("retry");
      expect(dolathOnRishGuided.feedbackCode).toBe("diacritic_wrong_side");
      expect(dolathOnRishFree.tier).toBe("retry");
      expect(dolathOnRishFree.feedbackCode).toBe("diacritic_wrong_side");

      const rishOnDolathGuided = evalTargetStrokes(rishHuman, dolath, "guided");
      const rishOnDolathFree = evalTargetStrokes(rishHuman, dolath, "freehand");
      expect(rishOnDolathGuided.tier).toBe("retry");
      expect(rishOnDolathGuided.feedbackCode).toBe("diacritic_wrong_side");
      expect(rishOnDolathFree.tier).toBe("retry");
      expect(rishOnDolathFree.feedbackCode).toBe("diacritic_wrong_side");
    });

    it("passes realistic single-line Mim loop + tail drawn naturally from the right (CCW or CW)", () => {
      const mimIso = buildLetterTarget("ܡ", { form: "isolated" })!;

      // Natural RTL counter-clockwise loop starting on right -> over top -> left -> down tail
      const mimCcw: StrokePoint[][] = [
        [
          { x: -0.12, y: -0.18 },
          { x: -0.16, y: -0.35 },
          { x: -0.32, y: -0.38 },
          { x: -0.44, y: -0.24 },
          { x: -0.34, y: -0.06 },
          { x: -0.16, y: -0.08 },
          { x: -0.45, y: -0.12 },
          { x: -0.46, y: 0.14 },
          { x: -0.51, y: 0.35 },
        ],
      ];
      // Alternative natural clockwise loop starting at top -> right -> bottom -> left -> down tail
      const mimCw: StrokePoint[][] = [
        [
          { x: -0.32, y: -0.38 },
          { x: -0.12, y: -0.26 },
          { x: -0.14, y: -0.08 },
          { x: -0.32, y: -0.04 },
          { x: -0.46, y: -0.16 },
          { x: -0.46, y: 0.12 },
          { x: -0.51, y: 0.35 },
        ],
      ];

      expect(evalTargetStrokes(mimCcw, mimIso, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(mimCcw, mimIso, "freehand").tier).toBe("pass");
      expect(evalTargetStrokes(mimCw, mimIso, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(mimCw, mimIso, "freehand").tier).toBe("pass");
    });

    it("passes exact and realistic double-loop traces for Semkat (ܣ) and He (ܗ)", () => {
      for (const ch of ["ܣ", "ܗ"]) {
        for (const form of ch === "ܣ"
          ? (["isolated", "initial", "medial", "final"] as const)
          : (["isolated", "final"] as const)) {
          const target = buildLetterTarget(ch, { form })!;
          const exactPixels = targetToCanvasPixels(target);
          const guided = evaluateCanvasPixels(exactPixels, target, "guided");
          const freehand = evaluateCanvasPixels(exactPixels, target, "freehand");
          expect(guided.tier).toBe("pass");
          expect(guided.totalScore).toBeGreaterThanOrEqual(90);
          expect(freehand.tier).toBe("pass");
          expect(freehand.totalScore).toBeGreaterThanOrEqual(90);
        }
      }
    });
  });
});
