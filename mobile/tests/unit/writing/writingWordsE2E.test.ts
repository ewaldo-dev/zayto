import fs from "fs";
import path from "path";
import initSqlJs from "sql.js";
import {
  createCanvasTransform,
  resampleStroke,
  screenToTarget,
  targetToScreen,
} from "../../../src/features/writing/engine/strokeGeometry";
import { evaluateDrawing } from "../../../src/features/writing/engine/writingEvaluatorEngine";
import {
  buildWordTarget,
  extractWritableWordParts,
} from "../../../src/features/writing/engine/writingTargetBuilder";
import {
  StrokePoint,
  WritingStage,
  WritingTarget,
} from "../../../src/features/writing/model/writingTypes";

const CANVAS_W = 360;
const CANVAS_H = 230;

function evalTargetStrokes(
  targetStrokes: readonly (readonly StrokePoint[])[],
  target: WritingTarget,
  stage: WritingStage,
  opts: { dxPx?: number; dyPx?: number; scale?: number; jitterPx?: number } = {}
) {
  const { dxPx = 0, dyPx = 0, scale = 1, jitterPx = 0 } = opts;
  const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);
  const rawPixels = targetStrokes.map((s) =>
    (s.length >= 2 ? resampleStroke(s, 36) : s).map((p) => targetToScreen(p, transform))
  );

  const flat = rawPixels.flat();
  const cx = flat.reduce((acc, p) => acc + p.x, 0) / Math.max(flat.length, 1);
  const cy = flat.reduce((acc, p) => acc + p.y, 0) / Math.max(flat.length, 1);

  const transformed = rawPixels.map((stroke, sIdx) =>
    stroke.map((p, idx) => ({
      x: cx + (p.x - cx) * scale + dxPx + (jitterPx ? Math.sin(idx * 1.7 + sIdx) * jitterPx : 0),
      y: cy + (p.y - cy) * scale + dyPx + (jitterPx ? Math.cos(idx * 2.1 + sIdx) * jitterPx : 0),
    }))
  );
  const mapped = transformed.map((s) => s.map((p) => screenToTarget(p, transform)));
  return evaluateDrawing(mapped, target, { stage });
}

/**
 * Synthesizes a realistic RTL nearest-neighbor pen trace across a word's body points
 * (starting from the rightmost point and lifting the pen across unjoined gaps > 0.22 UPM)
 * plus diacritic marks.
 */
function synthesizeWordTrace(target: WritingTarget): StrokePoint[][] {
  const remaining = target.bodyPoints.map((bp) => ({ x: bp.x, y: bp.y }));
  const chunks: StrokePoint[][] = [];

  while (remaining.length > 0) {
    // Pick rightmost remaining point to start each RTL chunk
    let startIdx = 0;
    for (let i = 1; i < remaining.length; i += 1) {
      if (remaining[i].x > remaining[startIdx].x) startIdx = i;
    }
    const chunk: StrokePoint[] = [remaining.splice(startIdx, 1)[0]];

    while (remaining.length > 0) {
      const last = chunk[chunk.length - 1];
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i += 1) {
        const d = Math.hypot(remaining[i].x - last.x, remaining[i].y - last.y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      if (bestIdx < 0 || bestDist > 0.22) break;
      chunk.push(remaining.splice(bestIdx, 1)[0]);
    }
    if (chunk.length >= 2) {
      chunks.push(chunk);
    }
  }

  const markStrokes = target.diacritics.map((d) => [{ x: d.anchor.x, y: d.anchor.y }]);
  return [...chunks, ...markStrokes];
}

function makeCanvasScribblePixels(): StrokePoint[][] {
  const pts: StrokePoint[] = [];
  for (let row = 0; row < 5; row += 1) {
    const y = 24 + row * 42;
    const ltr = row % 2 === 0;
    for (let step = 0; step <= 10; step += 1) {
      const frac = ltr ? step / 10 : 1 - step / 10;
      pts.push({ x: 20 + frac * (CANVAS_W - 40), y: y + (step % 2 === 0 ? -10 : 10) });
    }
  }
  return [pts];
}

describe("writingWordsE2E (all surayt.db words, ligatures, short/medium/long scoring)", () => {
  it("builds valid WritingTargets for 100% of words in surayt.db (with and without vowels)", async () => {
    const dbPath = path.resolve(__dirname, "../../../assets/database/surayt.db");
    const SQL = await initSqlJs();
    const db = new SQL.Database(fs.readFileSync(dbPath));

    try {
      const res = db.exec(
        "SELECT id, surayt_serto FROM words WHERE surayt_serto IS NOT NULL AND length(trim(surayt_serto)) > 0"
      );
      const rows = res[0]?.values ?? [];
      expect(rows.length).toBeGreaterThan(1500);

      let testedParts = 0;
      for (const row of rows) {
        const serto = String(row[1]);
        const parts = extractWritableWordParts(serto);
        expect(parts.length).toBeGreaterThanOrEqual(1);

        for (const part of parts) {
          const target = buildWordTarget(part);
          expect(target).not.toBeNull();
          expect(target!.outlinePaths.length).toBeGreaterThan(0);
          expect(target!.bodyPoints.length).toBeGreaterThanOrEqual(6);
          expect(Number.isFinite(target!.viewBox.width)).toBe(true);
          expect(target!.viewBox.width).toBeGreaterThan(0.5);
          testedParts += 1;
        }
      }
      expect(testedParts).toBeGreaterThan(1800);
    } finally {
      db.close();
    }
  });

  it("extracts clean headwords, splits phrases, and handles Syriac ligatures and Tatweel", () => {
    expect(extractWritableWordParts("ܟܳܡܰܚܬܷܢܢܶܗ - ܐܰܛ ܛܰܝܪܶܐ ܟܳܡܰܚܬܷܢܢܶܗ ܒܰܩ ܩܠܘܒܝܶܐ")).toEqual(["ܟܳܡܰܚܬܷܢܢܶܗ"]);

    expect(extractWritableWordParts("ܦܷܫ ܒܷܫܠܳܡܐ")).toEqual(["ܦܷܫ", "ܒܷܫܠܳܡܐ"]);

    // Lamadh+Olaph ligature (ܠܳܐ), Taw+Olaph (ܒܰܝܬܐ), and Tatweel (ܪܘܚܰܝـܝܶܗ) with Zow'e
    const loTarget = buildWordTarget("ܠܳܐ");
    const baytoTarget = buildWordTarget("ܒܰܝܬܐ");
    const tatweelTarget = buildWordTarget("ܪܘܚܰܝـܝܶܗ");

    expect(loTarget).not.toBeNull();
    expect(loTarget!.outlinePaths).toHaveLength(3);
    expect(baytoTarget).not.toBeNull();
    expect(baytoTarget!.outlinePaths).toHaveLength(5);
    expect(tatweelTarget).not.toBeNull();
    expect(tatweelTarget!.bodyPoints.length).toBeGreaterThan(30);
  });

  const lengthCases: readonly { label: string; word: string }[] = [
    { label: "short 3L (Abo)", word: "ܐܰܒܳܐ" },
    { label: "short 3L (Dar)", word: "ܕܰܪ" },
    { label: "medium 4L (Bayto, Taw+Olaph)", word: "ܒܰܝܬܐ" },
    { label: "medium 5L (Shlomo)", word: "ܫܠܳܡܐ" },
    { label: "medium 4L (Plan with Fe-p)", word: "ܦ݁ܠܰܢ" },
    { label: "long 7L (Maqeblalle)", word: "ܡܰܩܷܒܠܰܠܠܶܗ" },
    { label: "long 9L (Skandinavoye with Beth-v)", word: "ܣܟܰܢܕܝܢܰܒ݂ܳܝܶܐ" },
    { label: "long 10L (Turcabdinoyo)", word: "ܛܘܪܥܰܒܕܝܢܳܝܐ" },
  ];

  it.each(lengthCases)(
    "passes guided, copy, and freehand and rejects scribble/LTR/half for vocalized $label",
    ({ word }) => {
      const target = buildWordTarget(word)!;
      const trace = synthesizeWordTrace(target);

      const guided = evalTargetStrokes(trace, target, "guided", { jitterPx: 2 });
      expect(guided.tier).toBe("pass");
      expect(guided.totalScore).toBeGreaterThanOrEqual(80);

      const copy = evalTargetStrokes(trace, target, "copy", {
        dxPx: 14,
        dyPx: -6,
        scale: 0.92,
        jitterPx: 2,
      });
      expect(copy.tier).toBe("pass");

      const freehand = evalTargetStrokes(trace, target, "freehand", {
        dxPx: -18,
        dyPx: 8,
        scale: 0.88,
        jitterPx: 2,
      });
      expect(freehand.tier).toBe("pass");

      // Full-canvas scribble must fail hard
      const transform = createCanvasTransform(CANVAS_W, CANVAS_H, target.viewBox);
      const scribbleMapped = makeCanvasScribblePixels().map((s) =>
        s.map((p) => screenToTarget(p, transform))
      );
      const scribbleRes = evaluateDrawing(scribbleMapped, target, { stage: "guided" });
      expect(scribbleRes.tier).toBe("retry");
      expect(scribbleRes.totalScore).toBeLessThan(45);

      // Left-to-right writing must be caught
      const ltrTrace = [...trace]
        .slice(0, Math.max(1, trace.length - target.diacritics.length))
        .reverse()
        .map((s) => [...s].reverse());
      const ltrMarks = trace.slice(trace.length - target.diacritics.length);
      const ltrRes = evalTargetStrokes([...ltrTrace, ...ltrMarks], target, "guided");
      expect(ltrRes.tier).toBe("retry");
      expect(ltrRes.feedbackCode).toBe("wrong_direction");
    }
  );

  it("rejects drawing the wrong word of similar length", () => {
    const shlomo = buildWordTarget("ܫܠܳܡܐ")!;
    const bayto = buildWordTarget("ܒܰܝܬܐ")!;
    const turcabdinoyo = buildWordTarget("ܛܘܪܥܰܒܕܝܢܳܝܐ")!;
    const maqeblalle = buildWordTarget("ܡܰܩܷܒܠܰܠܠܶܗ")!;

    expect(evalTargetStrokes(synthesizeWordTrace(shlomo), bayto, "guided").tier).not.toBe("pass");
    expect(evalTargetStrokes(synthesizeWordTrace(bayto), shlomo, "guided").tier).not.toBe("pass");
    expect(
      evalTargetStrokes(synthesizeWordTrace(maqeblalle), turcabdinoyo, "guided").tier
    ).not.toBe("pass");
  });

  describe("mobile finger traces on vocalized words (Zow'e + alternative letters)", () => {
    it("passes realistic mobile finger trace on talavizyon (televisie) with 2-dash Zlama and large fingertip Pthoho", () => {
      const target = buildWordTarget("ܬܰܠܰܒܹܝܙܝܳܢ")!;
      expect(target.diacritics).toHaveLength(4);

      // Reproduces a real mobile fingertip trace (including separate Beth arch, generous
      // fingertip Pthoho triangles, and 2 separate slanted dash strokes for ܹ below Beth)
      const tawBody: StrokePoint[] = [
        { x: -0.22, y: -0.58 },
        { x: -0.24, y: -0.05 },
        { x: -0.09, y: -0.04 },
      ];
      const pthohoTaw: StrokePoint[] = [
        { x: -0.32, y: -0.75 },
        { x: -0.15, y: -0.88 },
        { x: -0.25, y: -0.88 },
        { x: -0.27, y: -0.74 },
      ];
      const lomadhToZay: StrokePoint[] = [
        { x: -1.08, y: -0.64 },
        { x: -0.56, y: -0.04 },
        { x: -1.1, y: -0.04 },
        { x: -1.68, y: -0.04 },
        { x: -1.88, y: -0.15 },
        { x: -2.02, y: -0.04 },
        { x: -2.14, y: -0.02 },
        { x: -2.08, y: -0.38 },
      ];
      const bethTopArch: StrokePoint[] = [
        { x: -1.48, y: -0.36 },
        { x: -1.15, y: -0.32 },
        { x: -1.12, y: -0.04 },
      ];
      const pthohoLomadh: StrokePoint[] = [
        { x: -1.15, y: -0.78 },
        { x: -0.96, y: -0.93 },
        { x: -1.1, y: -0.94 },
        { x: -1.12, y: -0.79 },
      ];
      // Two separate fingertip slanted dashes slightly offset left under Beth for ܹ (0x0739)
      const zlamaDash1: StrokePoint[] = [
        { x: -1.35, y: 0.16 },
        { x: -1.4, y: 0.25 },
      ];
      const zlamaDash2: StrokePoint[] = [
        { x: -1.5, y: 0.21 },
        { x: -1.56, y: 0.28 },
      ];
      const yudhNun: StrokePoint[] = [
        { x: -2.42, y: -0.14 },
        { x: -2.55, y: -0.05 },
        { x: -2.8, y: -0.06 },
        { x: -2.6, y: 0.36 },
      ];
      const zqofoYudh: StrokePoint[] = [
        { x: -2.48, y: -0.45 },
        { x: -2.38, y: -0.48 },
        { x: -2.42, y: -0.37 },
        { x: -2.52, y: -0.39 },
      ];

      const allStrokes: StrokePoint[][] = [
        tawBody,
        pthohoTaw,
        lomadhToZay,
        bethTopArch,
        pthohoLomadh,
        zlamaDash1,
        zlamaDash2,
        yudhNun,
        zqofoYudh,
      ];

      const guided = evalTargetStrokes(allStrokes, target, "guided", { jitterPx: 3 });
      expect(guided.tier).toBe("pass");
      expect(guided.totalScore).toBeGreaterThanOrEqual(80);

      const freehand = evalTargetStrokes(allStrokes, target, "freehand", {
        dxPx: -14,
        dyPx: 8,
        scale: 0.9,
        jitterPx: 3,
      });
      expect(freehand.tier).toBe("pass");

      // Omitting all Zow'e vowels when vowels are enabled must fail
      const noVowels = evalTargetStrokes(
        [tawBody, lomadhToZay, bethTopArch, yudhNun],
        target,
        "guided"
      );
      expect(noVowels.tier).not.toBe("pass");
      expect(noVowels.feedbackCode).toBe("missing_diacritic");

      // Placing ܹ on the wrong side (above instead of below) must fail
      const zlamaWrongSide = evalTargetStrokes(
        [
          tawBody,
          pthohoTaw,
          lomadhToZay,
          bethTopArch,
          pthohoLomadh,
          [
            { x: -1.42, y: -0.75 },
            { x: -1.46, y: -0.68 },
          ],
          yudhNun,
          zqofoYudh,
        ],
        target,
        "guided"
      );
      expect(zlamaWrongSide.tier).not.toBe("pass");
      expect(zlamaWrongSide.feedbackCode).toBe("diacritic_wrong_side");
    });

    it("passes slightly shifted fingertip Zow'e + alternative-letter marks and fails when missing", () => {
      // ܦ݁ܳܠܝܣ (polis: Fe-p dot above + Zqofo above + 4 consonants)
      const polis = buildWordTarget("ܦ݁ܳܠܝܣ")!;
      const trace = synthesizeWordTrace(polis);
      const bodyCount = trace.length - polis.diacritics.length;
      const bodyStrokes = trace.slice(0, bodyCount);

      // Slightly shifted and 2-stroke fingertip marks around each expected anchor
      const shiftedMarks: StrokePoint[][] = polis.diacritics.flatMap((d) =>
        d.kind === "vowel_mark"
          ? [
              [
                { x: d.anchor.x + 0.08, y: d.anchor.y - 0.04 },
                { x: d.anchor.x + 0.14, y: d.anchor.y + 0.04 },
              ],
              [
                { x: d.anchor.x + 0.02, y: d.anchor.y - 0.02 },
                { x: d.anchor.x + 0.07, y: d.anchor.y + 0.05 },
              ],
            ]
          : [[{ x: d.anchor.x + 0.1, y: d.anchor.y - 0.06 }]]
      );

      const passRes = evalTargetStrokes([...bodyStrokes, ...shiftedMarks], polis, "guided", {
        jitterPx: 3,
      });
      expect(passRes.tier).toBe("pass");
      expect(passRes.totalScore).toBeGreaterThanOrEqual(80);

      // Omitting all marks on vocalized word with Fe-p must fail
      const missingRes = evalTargetStrokes(bodyStrokes, polis, "guided");
      expect(missingRes.tier).not.toBe("pass");
      expect(missingRes.feedbackCode).toBe("missing_diacritic");
    });

    it("tolerates horizontal Zow'e drift across long vocalized words on empty canvas (copy/freehand)", () => {
      const longWords = ["ܬܰܠܰܒܹܝܙܝܳܢ", "ܛܘܪܥܰܒܕܝܢܳܝܐ", "ܡܰܩܷܒܠܰܠܠܶܗ"] as const;
      for (const word of longWords) {
        const target = buildWordTarget(word)!;
        const trace = synthesizeWordTrace(target);
        const bodyCount = trace.length - target.diacritics.length;
        const bodyStrokes = trace.slice(0, bodyCount);

        // Simulate realistic horizontal drift on Zow'e marks across a wide empty canvas
        const driftedMarks: StrokePoint[][] = target.diacritics.map((d, idx) => {
          const driftX = d.kind === "vowel_mark" ? (idx % 2 === 0 ? 0.24 : -0.24) : 0.08;
          const driftY = d.placement === "above" ? -0.06 : 0.06;
          return [
            { x: d.anchor.x + driftX - 0.05, y: d.anchor.y + driftY },
            { x: d.anchor.x + driftX + 0.05, y: d.anchor.y + driftY + 0.03 },
          ];
        });

        for (const stage of ["copy", "freehand"] as const) {
          const res = evalTargetStrokes([...bodyStrokes, ...driftedMarks], target, stage, {
            dxPx: -16,
            dyPx: 10,
            scale: 0.9,
            jitterPx: 3,
          });
          expect(res.tier).toBe("pass");
          expect(res.totalScore).toBeGreaterThanOrEqual(70);
        }
      }
    });

    it("re-aligns cleanly when a generous fingertip Zow'e triangle is longer than a short consonant chunk", () => {
      // ܒܰܝܬܐ (bayto): Beth+Yudh+Taw chunk + short final Olaph chunk + Pthoho above Beth
      const bayto = buildWordTarget("ܒܰܝܬܐ")!;
      const trace = synthesizeWordTrace(bayto);
      const bodyCount = trace.length - bayto.diacritics.length;
      const bodyStrokes = trace.slice(0, bodyCount);
      const pthoho = bayto.diacritics[0];

      // Generous closed fingertip Pthoho triangle with long perimeter (~0.62)
      const largePthoho: StrokePoint[] = [
        { x: pthoho.anchor.x - 0.1, y: pthoho.anchor.y + 0.06 },
        { x: pthoho.anchor.x + 0.1, y: pthoho.anchor.y + 0.06 },
        { x: pthoho.anchor.x, y: pthoho.anchor.y - 0.14 },
        { x: pthoho.anchor.x - 0.1, y: pthoho.anchor.y + 0.06 },
      ];

      for (const stage of ["copy", "freehand"] as const) {
        const res = evalTargetStrokes([...bodyStrokes, largePthoho], bayto, stage, {
          dxPx: 20,
          dyPx: -12,
          scale: 0.86,
          jitterPx: 2,
        });
        expect(res.tier).toBe("pass");
        expect(res.totalScore).toBeGreaterThanOrEqual(75);
      }
    });
  });
});
