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

function evaluateCanvasPixels(
  pixelStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage
) {
  const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);
  const mapped = pixelStrokes.map((s) => s.map((p) => screenToTarget(p, transform)));
  return evaluateDrawing(mapped, target, { stage });
}

function evalTargetStrokes(
  targetStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage,
  opts: { dxPx?: number; dyPx?: number; scale?: number; jitterPx?: number } = {}
) {
  const { dxPx = 0, dyPx = 0, scale = 1, jitterPx = 0 } = opts;
  const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);
  const rawPixels = targetStrokes.map((s) =>
    (s.length >= 2 ? resampleStroke(s, 32) : s).map((p) => targetToScreen(p, transform))
  );

  const flat = rawPixels.flat();
  const cx = flat.reduce((acc, p) => acc + p.x, 0) / Math.max(flat.length, 1);
  const cy = flat.reduce((acc, p) => acc + p.y, 0) / Math.max(flat.length, 1);

  const transformed = rawPixels.map((stroke, sIdx) =>
    stroke.map((p, idx) => ({
      x: cx + (p.x - cx) * scale + dxPx + (jitterPx ? Math.sin(idx * 1.9 + sIdx) * jitterPx : 0),
      y: cy + (p.y - cy) * scale + dyPx + (jitterPx ? Math.cos(idx * 2.3 + sIdx) * jitterPx : 0),
    }))
  );
  return evaluateCanvasPixels(transformed, target, stage);
}

/** Realistic human single-line finger strokes in NotoSansSyriacWestern UPM coordinates. */
const HUMAN_LETTER_TRACES: Record<string, StrokePoint[][]> = {
  ܐ: [
    [
      { x: -0.15, y: -0.64 },
      { x: -0.1, y: -0.49 },
      { x: -0.18, y: -0.15 },
      { x: -0.16, y: 0.06 },
    ],
  ],
  ܒ: [
    [
      { x: -0.5, y: -0.37 },
      { x: -0.25, y: -0.35 },
      { x: -0.1, y: -0.16 },
      { x: -0.18, y: -0.04 },
      { x: -0.62, y: -0.04 },
      { x: -0.79, y: -0.18 },
    ],
  ],
  ܓ: [
    [
      { x: -0.47, y: -0.09 },
      { x: -0.06, y: 0.22 },
      { x: -0.12, y: 0.35 },
      { x: -0.3, y: 0.28 },
      { x: -0.72, y: -0.07 },
      { x: -0.74, y: -0.2 },
    ],
  ],
  ܕ: [
    [
      { x: -0.22, y: -0.23 },
      { x: -0.11, y: -0.16 },
      { x: -0.13, y: -0.04 },
      { x: -0.23, y: 0.1 },
    ],
    [{ x: -0.19, y: 0.26 }],
  ],
  ܗ: [
    [
      { x: -0.11, y: -0.04 },
      { x: -0.12, y: -0.34 },
      { x: -0.25, y: -0.22 },
      { x: -0.32, y: -0.36 },
      { x: -0.56, y: -0.35 },
      { x: -0.63, y: -0.18 },
      { x: -0.48, y: -0.04 },
      { x: -0.28, y: -0.14 },
    ],
  ],
  ܘ: [
    [
      { x: -0.09, y: -0.22 },
      { x: -0.18, y: -0.36 },
      { x: -0.37, y: -0.35 },
      { x: -0.44, y: -0.19 },
      { x: -0.32, y: -0.04 },
      { x: -0.14, y: -0.07 },
      { x: -0.09, y: -0.22 },
    ],
  ],
  ܠ: [
    [
      { x: -0.58, y: -0.62 },
      { x: -0.2, y: -0.13 },
      { x: -0.25, y: -0.03 },
      { x: -0.4, y: -0.06 },
      { x: -0.84, y: -0.54 },
    ],
  ],
  ܡ: [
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
  ],
  ܣ: [
    [
      { x: -0.09, y: -0.18 },
      { x: -0.18, y: -0.35 },
      { x: -0.36, y: -0.34 },
      { x: -0.42, y: -0.15 },
      { x: -0.34, y: -0.04 },
      { x: -0.15, y: -0.05 },
      { x: -0.43, y: -0.05 },
      { x: -0.5, y: -0.31 },
      { x: -0.68, y: -0.33 },
      { x: -0.75, y: -0.14 },
      { x: -0.66, y: -0.04 },
      { x: -0.94, y: -0.05 },
      { x: -0.98, y: -0.16 },
    ],
  ],
  ܪ: [
    [
      { x: -0.22, y: -0.23 },
      { x: -0.11, y: -0.16 },
      { x: -0.13, y: -0.04 },
      { x: -0.23, y: 0.1 },
    ],
    [{ x: -0.17, y: -0.42 }],
  ],
  ܫ: [
    [
      { x: -0.09, y: -0.05 },
      { x: -0.24, y: -0.14 },
      { x: -0.36, y: -0.25 },
      { x: -0.46, y: -0.08 },
      { x: -0.62, y: -0.06 },
      { x: -0.71, y: -0.19 },
    ],
  ],
  ܬ: [
    [
      { x: -0.24, y: -0.6 },
      { x: -0.24, y: -0.14 },
      { x: -0.27, y: -0.04 },
      { x: -0.09, y: -0.04 },
    ],
  ],
};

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
    const angle = Math.PI * (1 - t);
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

describe("writingScoringE2E (pure shape-overlap, canvas pixels -> score & pass/fail)", () => {
  describe("1. Clean traces over real NotoSansSyriacWestern shapes must pass strongly", () => {
    it.each(Object.keys(HUMAN_LETTER_TRACES))(
      "passes guided and freehand trace strongly for letter %s",
      (ch) => {
        const target = buildLetterTarget(ch)!;
        const strokes = HUMAN_LETTER_TRACES[ch];

        const guided = evalTargetStrokes(strokes, target, "guided");
        const freehand = evalTargetStrokes(strokes, target, "freehand");

        expect(guided.tier).toBe("pass");
        expect(guided.totalScore).toBeGreaterThanOrEqual(85);
        expect(freehand.tier).toBe("pass");
        expect(freehand.totalScore).toBeGreaterThanOrEqual(85);
      }
    );

    it("passes realistic traces over connected words (ܐܰܒܳܐ and ܕܰܪ)", () => {
      const abo = buildWordTarget("ܐܰܒܳܐ")!;
      const bethOff = abo.outlinePaths[1].offsetX;
      const olaphFinOff = abo.outlinePaths[3].offsetX;
      const aboStrokes: StrokePoint[][] = [
        [
          { x: -0.15, y: -0.64 },
          { x: -0.1, y: -0.49 },
          { x: -0.18, y: -0.15 },
          { x: -0.16, y: 0.06 },
        ],
        [
          { x: bethOff - 0.5, y: -0.37 },
          { x: bethOff - 0.1, y: -0.15 },
          { x: bethOff - 0.58, y: -0.04 },
          { x: olaphFinOff - 0.13, y: -0.04 },
          { x: olaphFinOff - 0.13, y: -0.62 },
        ],
        ...abo.diacritics.map((d) => [{ x: d.anchor.x, y: d.anchor.y }]),
      ];

      expect(evalTargetStrokes(aboStrokes, abo, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(aboStrokes, abo, "freehand").tier).toBe("pass");
    });
  });

  describe("2. Realistic human handwriting (jitter, shift, scale) must pass", () => {
    it("passes natural finger jitter in guided mode and shifted/scaled freehand", () => {
      for (const ch of ["ܐ", "ܒ", "ܕ", "ܪ", "ܫ", "ܡ", "ܣ"]) {
        const target = buildLetterTarget(ch)!;
        const guided = evalTargetStrokes(HUMAN_LETTER_TRACES[ch], target, "guided", {
          dxPx: 5,
          dyPx: -4,
          jitterPx: 4,
        });
        expect(guided.tier).toBe("pass");

        const freehand = evalTargetStrokes(HUMAN_LETTER_TRACES[ch], target, "freehand", {
          dxPx: -38,
          dyPx: 12,
          scale: 0.82,
          jitterPx: 3,
        });
        expect(freehand.tier).toBe("pass");
      }
    });
  });

  describe("3. Random scribbles, smiley, circle, line, full-canvas scribble, single dot MUST fail hard", () => {
    it("rejects the smiley face drawn on Olaf in BOTH guided and freehand modes", () => {
      const olaf = buildLetterTarget("ܐ")!;
      const smileyLeft = makeSmileyPixels(55, 60, 110);
      const smileyCentered = makeSmileyPixels(150, 75, 110);

      expect(evaluateCanvasPixels(smileyLeft, olaf, "guided").tier).toBe("retry");
      expect(evaluateCanvasPixels(smileyLeft, olaf, "guided").totalScore).toBeLessThan(40);
      expect(evaluateCanvasPixels(smileyLeft, olaf, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(smileyLeft, olaf, "freehand").totalScore).toBeLessThan(50);
      expect(evaluateCanvasPixels(smileyCentered, olaf, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(smileyCentered, olaf, "freehand").totalScore).toBeLessThan(50);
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

      expect(evaluateCanvasPixels(horizontalLine, olaf, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(horizontalLine, shlomo, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(circle, olaf, "freehand").tier).toBe("retry");
      expect(evaluateCanvasPixels(circle, beth, "freehand").tier).toBe("retry");
    });
  });

  describe("4. Wrong letter (drawing letter A for target B) MUST fail", () => {
    const mismatchPairs: readonly [string, string][] = [
      ["ܒ", "ܐ"],
      ["ܐ", "ܒ"],
      ["ܓ", "ܘ"],
      ["ܘ", "ܫ"],
      ["ܪ", "ܕ"],
      ["ܕ", "ܪ"],
      ["ܬ", "ܒ"],
      ["ܡ", "ܠ"],
    ];

    it.each(mismatchPairs)("fails when drawing %s for target %s", (drawnChar, targetChar) => {
      const expectedTarget = buildLetterTarget(targetChar)!;
      const drawnStrokes = HUMAN_LETTER_TRACES[drawnChar];
      const res = evalTargetStrokes(drawnStrokes, expectedTarget, "freehand");
      expect(res.tier).not.toBe("pass");
      expect(res.totalScore).toBeLessThan(65);
    });
  });

  describe("5. Incomplete half-letters and global LTR writing on wide letters/words MUST fail", () => {
    it("fails when only half of a letter is drawn", () => {
      for (const ch of ["ܒ", "ܐ", "ܫ"]) {
        const target = buildLetterTarget(ch)!;
        const full = resampleStroke(HUMAN_LETTER_TRACES[ch][0], 32);
        const half = full.slice(0, 14);
        expect(evalTargetStrokes([half], target, "guided").tier).not.toBe("pass");
        expect(evalTargetStrokes([half], target, "freehand").tier).not.toBe("pass");
      }
    });

    it("catches left-to-right writing on wide letters (Beth, Shin) and words", () => {
      for (const ch of ["ܒ", "ܫ"]) {
        const target = buildLetterTarget(ch)!;
        const ltrStroke = [...HUMAN_LETTER_TRACES[ch][0]].reverse();
        const res = evalTargetStrokes([ltrStroke], target, "freehand");
        expect(res.tier).toBe("retry");
        expect(res.feedbackCode).toBe("wrong_direction");
      }

      // Word drawn left-to-right: Rish first, then Dolath
      const dar = buildWordTarget("ܕܰܪ")!;
      const rishOff = dar.outlinePaths[2].offsetX;
      const ltrWord: StrokePoint[][] = [
        [
          { x: rishOff - 0.22, y: -0.23 },
          { x: rishOff - 0.14, y: -0.05 },
          { x: rishOff - 0.22, y: 0.09 },
        ],
        [
          { x: -0.22, y: -0.23 },
          { x: -0.14, y: -0.05 },
          { x: -0.22, y: 0.09 },
        ],
        ...dar.diacritics.map((d) => [{ x: d.anchor.x, y: d.anchor.y }]),
      ];
      const wordRes = evalTargetStrokes(ltrWord, dar, "guided");
      expect(wordRes.tier).toBe("retry");
      expect(wordRes.feedbackCode).toBe("wrong_direction");
    });
  });

  describe("6. Stroke-order freedom on thick/compact/looped letters (Shin, Dolath, Rish, Mim)", () => {
    it("passes Shin initial, curved Dolath head, and Mim drawn both CW and CCW", () => {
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

      const dolath = buildLetterTarget("ܕ")!;
      const dolathCurved: StrokePoint[][] = [
        [
          { x: -0.25, y: -0.14 },
          { x: -0.18, y: -0.25 },
          { x: -0.09, y: -0.14 },
          { x: -0.14, y: -0.01 },
          { x: -0.24, y: 0.1 },
        ],
        [{ x: -0.15, y: 0.25 }],
      ];
      expect(evalTargetStrokes(dolathCurved, dolath, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(dolathCurved, dolath, "freehand").tier).toBe("pass");

      const mimIso = buildLetterTarget("ܡ")!;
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
      expect(evalTargetStrokes(mimCw, mimIso, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(mimCw, mimIso, "freehand").tier).toBe("pass");
    });
  });
});
