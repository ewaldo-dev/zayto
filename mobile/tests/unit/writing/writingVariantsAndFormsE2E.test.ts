import {
  createCanvasTransform,
  resampleStroke,
  screenToTarget,
  targetToScreen,
} from "../../../src/features/writing/engine/strokeGeometry";
import { evaluateDrawing } from "../../../src/features/writing/engine/writingEvaluatorEngine";
import { buildLetterTarget } from "../../../src/features/writing/engine/writingTargetBuilder";
import {
  StrokePoint,
  WritingStage,
  WritingTarget,
} from "../../../src/features/writing/model/writingTypes";

const CANVAS_W = 360;
const CANVAS_H = 270;

function evalTargetStrokes(
  targetStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage,
  opts: { dxPx?: number; dyPx?: number; scale?: number; jitterPx?: number } = {}
) {
  const { dxPx = 0, dyPx = 0, scale = 1, jitterPx = 0 } = opts;
  const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);
  const rawPixels = targetStrokes.map((s) =>
    (s.length >= 2 ? resampleStroke(s, 28) : s).map((p) => targetToScreen(p, transform))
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
  const mapped = transformed.map((s) => s.map((p) => screenToTarget(p, transform)));
  return evaluateDrawing(mapped, target, { stage });
}

function makeTildeStroke(anchor: StrokePoint): StrokePoint[] {
  return [
    { x: anchor.x + 0.11, y: anchor.y - 0.02 },
    { x: anchor.x + 0.04, y: anchor.y + 0.03 },
    { x: anchor.x - 0.04, y: anchor.y - 0.03 },
    { x: anchor.x - 0.11, y: anchor.y + 0.02 },
  ];
}

/** Realistic human body traces (without variant diacritics) in font UPM space. */
const BASE_BODY_TRACES: Record<string, StrokePoint[]> = {
  ܒ: [
    { x: -0.5, y: -0.37 },
    { x: -0.25, y: -0.35 },
    { x: -0.1, y: -0.16 },
    { x: -0.18, y: -0.04 },
    { x: -0.62, y: -0.04 },
    { x: -0.79, y: -0.18 },
  ],
  ܓ: [
    { x: -0.47, y: -0.09 },
    { x: -0.06, y: 0.22 },
    { x: -0.12, y: 0.35 },
    { x: -0.3, y: 0.28 },
    { x: -0.72, y: -0.07 },
    { x: -0.74, y: -0.2 },
  ],
  ܕ: [
    { x: -0.22, y: -0.23 },
    { x: -0.11, y: -0.16 },
    { x: -0.13, y: -0.04 },
    { x: -0.23, y: 0.1 },
  ],
  ܙ: [
    { x: -0.12, y: -0.38 },
    { x: -0.13, y: -0.16 },
    { x: -0.17, y: 0.05 },
  ],
  ܟ: [
    { x: -0.23, y: -0.16 },
    { x: -0.13, y: -0.08 },
    { x: -0.25, y: 0.02 },
    { x: -0.32, y: 0.2 },
    { x: -0.44, y: 0.34 },
  ],
  ܦ: [
    { x: -0.11, y: -0.18 },
    { x: -0.15, y: -0.44 },
    { x: -0.32, y: -0.48 },
    { x: -0.43, y: -0.26 },
    { x: -0.3, y: -0.06 },
    { x: -0.14, y: -0.05 },
    { x: -0.62, y: -0.05 },
    { x: -0.74, y: -0.18 },
  ],
  ܫ: [
    { x: -0.09, y: -0.05 },
    { x: -0.24, y: -0.14 },
    { x: -0.36, y: -0.25 },
    { x: -0.46, y: -0.08 },
    { x: -0.62, y: -0.06 },
    { x: -0.71, y: -0.19 },
  ],
  ܬ: [
    { x: -0.24, y: -0.6 },
    { x: -0.24, y: -0.14 },
    { x: -0.27, y: -0.04 },
    { x: -0.09, y: -0.04 },
  ],
};

function buildVariantDrawing(variantGlyph: string, baseGlyph: string): StrokePoint[][] {
  const target = buildLetterTarget(variantGlyph)!;
  const body = BASE_BODY_TRACES[baseGlyph];
  const markStrokes = target.diacritics.map((d) =>
    d.kind === "tilde" ? makeTildeStroke(d.anchor) : [{ x: d.anchor.x, y: d.anchor.y }]
  );
  return [body, ...markStrokes];
}

function buildBaseDrawing(baseGlyph: string): StrokePoint[][] {
  const target = buildLetterTarget(baseGlyph)!;
  const body = BASE_BODY_TRACES[baseGlyph];
  const markStrokes = target.diacritics.map((d) => [{ x: d.anchor.x, y: d.anchor.y }]);
  return [body, ...markStrokes];
}

describe("writingVariantsAndFormsE2E (alternative letters & contextual forms)", () => {
  const variantPairs: readonly { variant: string; base: string; label: string }[] = [
    { variant: "ܒ݂", base: "ܒ", label: "Beth-v" },
    { variant: "ܓܼ", base: "ܓ", label: "Gomal-g" },
    { variant: "ܔ", base: "ܓ", label: "Gomal-j" },
    { variant: "ܕ݂", base: "ܕ", label: "Doladh-soft" },
    { variant: "ܙ̰", base: "ܙ", label: "Zay-z" },
    { variant: "ܟܼ", base: "ܟ", label: "Kof-x" },
    { variant: "ܦ݁", base: "ܦ", label: "Fe-p" },
    { variant: "ܫ̰", base: "ܫ", label: "Shin-c" },
    { variant: "ܬܼ", base: "ܬ", label: "Taw-t" },
  ];

  describe("1. All 9 alternative sound-variant letters pass cleanly when drawn accurately", () => {
    it.each(variantPairs)(
      "passes guided and freehand trace for $label ($variant)",
      ({ variant, base }) => {
        const target = buildLetterTarget(variant)!;
        const strokes = buildVariantDrawing(variant, base);

        const guided = evalTargetStrokes(strokes, target, "guided", { jitterPx: 3 });
        const freehand = evalTargetStrokes(strokes, target, "freehand", {
          dxPx: -24,
          dyPx: 10,
          scale: 0.9,
          jitterPx: 3,
        });

        expect(guided.tier).toBe("pass");
        expect(guided.totalScore).toBeGreaterThanOrEqual(80);
        expect(freehand.tier).toBe("pass");
        expect(freehand.totalScore).toBeGreaterThanOrEqual(80);
      }
    );
  });

  describe("2. Base and variant letters mutually reject each other", () => {
    it.each(variantPairs)(
      "rejects plain $base drawn on $label ($variant) and rejects $label drawn on plain $base",
      ({ variant, base }) => {
        const variantTarget = buildLetterTarget(variant)!;
        const baseTarget = buildLetterTarget(base)!;

        // Drawing base letter when variant is requested -> missing_diacritic fail
        const baseOnVariant = evalTargetStrokes(buildBaseDrawing(base), variantTarget, "guided");
        expect(baseOnVariant.tier).not.toBe("pass");
        expect(baseOnVariant.feedbackCode).toBe("missing_diacritic");

        // Drawing variant letter when plain base is requested -> unexpected_diacritic fail
        const variantOnBaseGuided = evalTargetStrokes(
          buildVariantDrawing(variant, base),
          baseTarget,
          "guided"
        );
        expect(variantOnBaseGuided.tier).not.toBe("pass");
        expect(variantOnBaseGuided.feedbackCode).toBe("unexpected_diacritic");

        const variantOnBaseFreehand = evalTargetStrokes(
          buildVariantDrawing(variant, base),
          baseTarget,
          "freehand"
        );
        expect(variantOnBaseFreehand.tier).not.toBe("pass");
      }
    );

    it("mutually rejects Gomal-j (dot inside arch) vs Gomal-g (dot far below)", () => {
      const gomalJTarget = buildLetterTarget("ܔ")!;
      const gomalGTarget = buildLetterTarget("ܓܼ")!;

      const jOnG = evalTargetStrokes(buildVariantDrawing("ܔ", "ܓ"), gomalGTarget, "guided");
      const gOnJ = evalTargetStrokes(buildVariantDrawing("ܓܼ", "ܓ"), gomalJTarget, "guided");

      expect(jOnG.tier).not.toBe("pass");
      expect(jOnG.feedbackCode).toBe("diacritic_wrong_side");
      expect(gOnJ.tier).not.toBe("pass");
      expect(gOnJ.feedbackCode).toBe("diacritic_wrong_side");
    });

    it("still passes a legitimate 2-stroke body drawing on a plain base letter", () => {
      const beth = buildLetterTarget("ܒ")!;
      const stroke1: StrokePoint[] = [
        { x: -0.5, y: -0.37 },
        { x: -0.25, y: -0.35 },
        { x: -0.1, y: -0.16 },
        { x: -0.18, y: -0.04 },
      ];
      const stroke2: StrokePoint[] = [
        { x: -0.18, y: -0.04 },
        { x: -0.62, y: -0.04 },
        { x: -0.79, y: -0.18 },
      ];
      const res = evalTargetStrokes([stroke1, stroke2], beth, "guided");
      expect(res.tier).toBe("pass");
      expect(res.totalScore).toBeGreaterThanOrEqual(80);
    });
  });

  describe("3. Contextual form switching updates scoring target (not stuck on isolated)", () => {
    it("scores Kof isolated vs Kof initial against their own distinct shapes", () => {
      const kofIso = buildLetterTarget("ܟ", { form: "isolated" })!;
      const kofInit = buildLetterTarget("ܟ", { form: "initial" })!;

      const kofIsoStroke = [BASE_BODY_TRACES["ܟ"]];
      const kofInitStroke: StrokePoint[][] = [
        [
          { x: -0.3, y: -0.4 },
          { x: -0.14, y: -0.32 },
          { x: -0.12, y: -0.1 },
          { x: -0.25, y: -0.04 },
          { x: -0.56, y: -0.04 },
        ],
      ];

      expect(evalTargetStrokes(kofIsoStroke, kofIso, "guided").tier).toBe("pass");
      expect(evalTargetStrokes(kofInitStroke, kofInit, "guided").tier).toBe("pass");

      // Drawing isolated Kof when initial Kof is selected MUST fail (and vice versa)
      expect(evalTargetStrokes(kofIsoStroke, kofInit, "guided").tier).not.toBe("pass");
      expect(evalTargetStrokes(kofInitStroke, kofIso, "guided").tier).not.toBe("pass");
    });

    it("scores Kof-x initial with its shifted mark anchor and passes cleanly", () => {
      const kofXInit = buildLetterTarget("ܟܼ", { form: "initial" })!;
      const kofInitBody: StrokePoint[] = [
        { x: -0.3, y: -0.4 },
        { x: -0.14, y: -0.32 },
        { x: -0.12, y: -0.1 },
        { x: -0.25, y: -0.04 },
        { x: -0.56, y: -0.04 },
      ];
      const dot = [{ x: kofXInit.diacritics[0].anchor.x, y: kofXInit.diacritics[0].anchor.y }];

      expect(evalTargetStrokes([kofInitBody, dot], kofXInit, "guided").tier).toBe("pass");
      expect(evalTargetStrokes([kofInitBody], kofXInit, "guided").tier).not.toBe("pass");
    });

    it("scores Beth-v initial and right-only Taw-t final accurately", () => {
      const bethVInit = buildLetterTarget("ܒ݂", { form: "initial" })!;
      const bethInitBody: StrokePoint[] = [
        { x: -0.44, y: -0.37 },
        { x: -0.18, y: -0.35 },
        { x: -0.1, y: -0.15 },
        { x: -0.2, y: -0.04 },
        { x: -0.6, y: -0.04 },
      ];
      const bethDot = [
        { x: bethVInit.diacritics[0].anchor.x, y: bethVInit.diacritics[0].anchor.y },
      ];
      expect(evalTargetStrokes([bethInitBody, bethDot], bethVInit, "guided").tier).toBe("pass");
      expect(evalTargetStrokes([bethInitBody], bethVInit, "guided").tier).not.toBe("pass");

      // Right-only Taw-t medial clamps to final and passes with final trace + dot
      const tawTMedial = buildLetterTarget("ܬܼ", { form: "medial" })!;
      const tawFinalBody: StrokePoint[] = [
        { x: -0.04, y: -0.04 },
        { x: -0.48, y: -0.04 },
        { x: -0.44, y: -0.24 },
        { x: -0.42, y: -0.56 },
      ];
      const tawDot = [
        { x: tawTMedial.diacritics[0].anchor.x, y: tawTMedial.diacritics[0].anchor.y },
      ];
      expect(evalTargetStrokes([tawFinalBody, tawDot], tawTMedial, "guided").tier).toBe("pass");
    });
  });
});
