import { SertoContextualForm } from "../../../engine/suraytLinguistics";
import { DiacriticTemplate, GlyphTemplate, StrokePoint } from "./writingTypes";

type PtTuple = readonly [number, number];

function pts(tuples: readonly PtTuple[]): StrokePoint[] {
  return tuples.map(([x, y]) => ({ x, y }));
}

function makeGlyph(
  codePoint: number,
  form: SertoContextualForm,
  strokes: readonly (readonly PtTuple[])[],
  opts: {
    joinIn?: PtTuple;
    joinOut?: PtTuple;
    top?: PtTuple;
    bottom?: PtTuple;
    inherentDiacritics?: ("above" | "below")[];
    advanceWidth?: number;
  } = {}
): GlyphTemplate {
  const skeletonStrokes = strokes.map(pts);
  return {
    codePoint,
    form,
    skeletonStrokes,
    joinIn: opts.joinIn ? { x: opts.joinIn[0], y: opts.joinIn[1] } : undefined,
    joinOut: opts.joinOut ? { x: opts.joinOut[0], y: opts.joinOut[1] } : undefined,
    topAnchor: opts.top ? { x: opts.top[0], y: opts.top[1] } : { x: -0.4, y: -0.85 },
    bottomAnchor: opts.bottom ? { x: opts.bottom[0], y: opts.bottom[1] } : { x: -0.4, y: 0.4 },
    inherentDiacritics: opts.inherentDiacritics,
    advanceWidth: opts.advanceWidth ?? 0.9,
  };
}

/**
 * Starter centerline templates for Western Syriac (Serto) consonants and Zow'e vowels.
 * Coordinates follow baseline y = 0 (up is negative, down is positive) in RTL order.
 * Refine or extend entries using tools/serto-stroke-tracer.html.
 */
export const SERTO_GLYPH_TEMPLATES: readonly GlyphTemplate[] = [
  // 0x0710 Olaph (right-join-only)
  makeGlyph(
    0x0710,
    "isolated",
    [
      [
        [-0.18, -1.05],
        [-0.26, -0.55],
        [-0.34, 0.0],
        [-0.42, 0.12],
      ],
    ],
    {
      top: [-0.28, -1.25],
      bottom: [-0.35, 0.4],
      advanceWidth: 0.65,
    }
  ),
  makeGlyph(
    0x0710,
    "final",
    [
      [
        [0.0, 0.0],
        [-0.18, -0.05],
        [-0.28, -0.55],
        [-0.36, -1.05],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      top: [-0.3, -1.25],
      bottom: [-0.22, 0.4],
      advanceWidth: 0.6,
    }
  ),

  // 0x0712 Beth (dual-joining)
  makeGlyph(
    0x0712,
    "isolated",
    [
      [
        [0.0, -0.52],
        [-0.08, -0.05],
        [-0.45, 0.0],
        [-0.88, 0.0],
      ],
    ],
    {
      top: [-0.42, -0.85],
      bottom: [-0.42, 0.35],
      advanceWidth: 1.0,
    }
  ),
  makeGlyph(
    0x0712,
    "initial",
    [
      [
        [0.0, -0.5],
        [-0.08, -0.04],
        [-0.45, 0.0],
        [-0.82, 0.0],
      ],
    ],
    {
      joinOut: [-0.82, 0.0],
      top: [-0.4, -0.85],
      bottom: [-0.4, 0.35],
      advanceWidth: 0.85,
    }
  ),
  makeGlyph(
    0x0712,
    "medial",
    [
      [
        [0.0, 0.0],
        [-0.18, -0.45],
        [-0.32, 0.0],
        [-0.72, 0.0],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      joinOut: [-0.72, 0.0],
      top: [-0.35, -0.85],
      bottom: [-0.35, 0.35],
      advanceWidth: 0.75,
    }
  ),
  makeGlyph(
    0x0712,
    "final",
    [
      [
        [0.0, 0.0],
        [-0.18, -0.45],
        [-0.32, 0.0],
        [-0.86, 0.0],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      top: [-0.42, -0.85],
      bottom: [-0.42, 0.35],
      advanceWidth: 0.9,
    }
  ),

  // 0x0713 Gomal (dual-joining)
  makeGlyph(
    0x0713,
    "isolated",
    [
      [
        [0.0, -0.42],
        [-0.28, -0.48],
        [-0.55, -0.08],
        [-0.86, 0.38],
      ],
    ],
    {
      top: [-0.35, -0.85],
      bottom: [-0.45, 0.55],
      advanceWidth: 0.95,
    }
  ),
  makeGlyph(
    0x0713,
    "initial",
    [
      [
        [0.0, -0.4],
        [-0.28, -0.44],
        [-0.54, -0.04],
        [-0.82, 0.0],
      ],
    ],
    {
      joinOut: [-0.82, 0.0],
      top: [-0.36, -0.82],
      bottom: [-0.4, 0.4],
      advanceWidth: 0.85,
    }
  ),

  // 0x0715 Dolath (right-join-only, inherent dot below)
  makeGlyph(
    0x0715,
    "isolated",
    [
      [
        [0.0, -0.48],
        [-0.16, -0.1],
        [-0.46, 0.0],
        [-0.76, -0.04],
      ],
    ],
    {
      top: [-0.36, -0.82],
      bottom: [-0.4, 0.36],
      inherentDiacritics: ["below"],
      advanceWidth: 0.88,
    }
  ),
  makeGlyph(
    0x0715,
    "final",
    [
      [
        [0.0, 0.0],
        [-0.22, -0.44],
        [-0.45, -0.04],
        [-0.78, 0.0],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      top: [-0.38, -0.82],
      bottom: [-0.4, 0.36],
      inherentDiacritics: ["below"],
      advanceWidth: 0.85,
    }
  ),

  // 0x0717 He (right-join-only)
  makeGlyph(
    0x0717,
    "isolated",
    [
      [
        [0.0, -0.42],
        [-0.22, -0.56],
        [-0.46, -0.32],
        [-0.36, 0.0],
        [-0.74, 0.0],
      ],
    ],
    {
      top: [-0.35, -0.88],
      bottom: [-0.38, 0.36],
      advanceWidth: 0.88,
    }
  ),

  // 0x0718 Waw (right-join-only)
  makeGlyph(
    0x0718,
    "isolated",
    [
      [
        [-0.14, -0.36],
        [-0.38, -0.52],
        [-0.62, -0.26],
        [-0.42, 0.0],
        [-0.14, -0.18],
        [-0.2, -0.36],
      ],
    ],
    {
      top: [-0.38, -0.85],
      bottom: [-0.38, 0.36],
      advanceWidth: 0.78,
    }
  ),
  makeGlyph(
    0x0718,
    "final",
    [
      [
        [0.0, 0.0],
        [-0.22, -0.02],
        [-0.42, -0.48],
        [-0.64, -0.24],
        [-0.44, 0.0],
        [-0.24, -0.04],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      top: [-0.42, -0.85],
      bottom: [-0.4, 0.36],
      advanceWidth: 0.78,
    }
  ),

  // 0x0719 Zayn (right-join-only)
  makeGlyph(
    0x0719,
    "isolated",
    [
      [
        [-0.12, -0.58],
        [-0.28, -0.18],
        [-0.46, 0.22],
      ],
    ],
    {
      top: [-0.25, -0.88],
      bottom: [-0.34, 0.48],
      advanceWidth: 0.62,
    }
  ),

  // 0x071A Heth (dual-joining)
  makeGlyph(
    0x071a,
    "isolated",
    [
      [
        [0.0, -0.42],
        [-0.24, -0.02],
        [-0.46, -0.42],
        [-0.68, 0.0],
        [-0.92, 0.0],
      ],
    ],
    {
      top: [-0.45, -0.82],
      bottom: [-0.45, 0.36],
      advanceWidth: 1.0,
    }
  ),

  // 0x071B Teth (dual-joining)
  makeGlyph(
    0x071b,
    "isolated",
    [
      [
        [-0.12, -0.95],
        [-0.18, -0.08],
        [-0.48, 0.04],
        [-0.74, -0.32],
        [-0.46, -0.48],
        [-0.2, -0.1],
      ],
    ],
    {
      top: [-0.42, -1.15],
      bottom: [-0.42, 0.38],
      advanceWidth: 0.92,
    }
  ),

  // 0x071D Yudh (dual-joining)
  makeGlyph(
    0x071d,
    "isolated",
    [
      [
        [0.0, -0.38],
        [-0.18, -0.02],
        [-0.46, 0.0],
      ],
    ],
    {
      top: [-0.22, -0.78],
      bottom: [-0.24, 0.36],
      advanceWidth: 0.6,
    }
  ),
  makeGlyph(
    0x071d,
    "initial",
    [
      [
        [0.0, -0.36],
        [-0.18, 0.0],
        [-0.48, 0.0],
      ],
    ],
    {
      joinOut: [-0.48, 0.0],
      top: [-0.22, -0.78],
      bottom: [-0.24, 0.36],
      advanceWidth: 0.52,
    }
  ),
  makeGlyph(
    0x071d,
    "medial",
    [
      [
        [0.0, 0.0],
        [-0.16, -0.34],
        [-0.32, 0.0],
        [-0.52, 0.0],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      joinOut: [-0.52, 0.0],
      top: [-0.24, -0.78],
      bottom: [-0.24, 0.36],
      advanceWidth: 0.55,
    }
  ),

  // 0x071F Koph (dual-joining)
  makeGlyph(
    0x071f,
    "isolated",
    [
      [
        [0.0, -0.5],
        [-0.22, -0.58],
        [-0.36, -0.04],
        [-0.78, 0.24],
      ],
    ],
    {
      top: [-0.35, -0.88],
      bottom: [-0.42, 0.48],
      advanceWidth: 0.92,
    }
  ),

  // 0x0720 Lamadh (dual-joining)
  makeGlyph(
    0x0720,
    "isolated",
    [
      [
        [0.0, -1.08],
        [-0.16, -0.45],
        [-0.34, 0.0],
        [-0.74, -0.08],
      ],
    ],
    {
      top: [-0.28, -1.26],
      bottom: [-0.36, 0.38],
      advanceWidth: 0.88,
    }
  ),
  makeGlyph(
    0x0720,
    "initial",
    [
      [
        [0.0, -1.08],
        [-0.16, -0.46],
        [-0.32, 0.0],
        [-0.72, 0.0],
      ],
    ],
    {
      joinOut: [-0.72, 0.0],
      top: [-0.28, -1.26],
      bottom: [-0.36, 0.38],
      advanceWidth: 0.76,
    }
  ),
  makeGlyph(
    0x0720,
    "medial",
    [
      [
        [0.0, 0.0],
        [-0.16, -0.04],
        [-0.24, -1.02],
        [-0.38, 0.0],
        [-0.72, 0.0],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      joinOut: [-0.72, 0.0],
      top: [-0.3, -1.24],
      bottom: [-0.36, 0.38],
      advanceWidth: 0.76,
    }
  ),

  // 0x0721 Mim (dual-joining)
  makeGlyph(
    0x0721,
    "isolated",
    [
      [
        [0.0, -0.34],
        [-0.24, -0.52],
        [-0.52, -0.26],
        [-0.32, 0.0],
        [-0.62, 0.36],
      ],
    ],
    {
      top: [-0.32, -0.84],
      bottom: [-0.38, 0.52],
      advanceWidth: 0.85,
    }
  ),
  makeGlyph(
    0x0721,
    "medial",
    [
      [
        [0.0, 0.0],
        [-0.2, -0.48],
        [-0.48, -0.26],
        [-0.34, 0.0],
        [-0.72, 0.0],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      joinOut: [-0.72, 0.0],
      top: [-0.34, -0.84],
      bottom: [-0.36, 0.38],
      advanceWidth: 0.76,
    }
  ),
  makeGlyph(
    0x0721,
    "final",
    [
      [
        [0.0, 0.0],
        [-0.2, -0.48],
        [-0.48, -0.24],
        [-0.32, 0.0],
        [-0.58, 0.38],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      top: [-0.34, -0.84],
      bottom: [-0.38, 0.52],
      advanceWidth: 0.82,
    }
  ),

  // 0x0722 Nun (dual-joining)
  makeGlyph(
    0x0722,
    "isolated",
    [
      [
        [0.0, -0.54],
        [-0.14, -0.05],
        [-0.42, 0.28],
        [-0.76, 0.16],
      ],
    ],
    {
      top: [-0.32, -0.84],
      bottom: [-0.4, 0.5],
      advanceWidth: 0.88,
    }
  ),
  makeGlyph(
    0x0722,
    "initial",
    [
      [
        [0.0, -0.52],
        [-0.14, 0.0],
        [-0.54, 0.0],
      ],
    ],
    {
      joinOut: [-0.54, 0.0],
      top: [-0.26, -0.84],
      bottom: [-0.28, 0.36],
      advanceWidth: 0.58,
    }
  ),

  // 0x0723 Semkath (dual-joining)
  makeGlyph(
    0x0723,
    "isolated",
    [
      [
        [0.0, -0.36],
        [-0.22, -0.5],
        [-0.42, -0.12],
        [-0.62, -0.48],
        [-0.84, -0.2],
        [-0.66, 0.0],
      ],
    ],
    {
      top: [-0.42, -0.84],
      bottom: [-0.42, 0.38],
      advanceWidth: 0.96,
    }
  ),

  // 0x0725 E (dual-joining)
  makeGlyph(
    0x0725,
    "isolated",
    [
      [
        [0.0, -0.44],
        [-0.36, -0.28],
        [-0.18, 0.0],
        [-0.74, 0.16],
      ],
    ],
    {
      top: [-0.34, -0.82],
      bottom: [-0.38, 0.42],
      advanceWidth: 0.88,
    }
  ),

  // 0x0726 Pe (dual-joining)
  makeGlyph(
    0x0726,
    "isolated",
    [
      [
        [0.0, -0.18],
        [-0.22, -0.52],
        [-0.56, -0.34],
        [-0.42, 0.0],
        [-0.82, 0.0],
      ],
    ],
    {
      top: [-0.38, -0.84],
      bottom: [-0.4, 0.36],
      advanceWidth: 0.92,
    }
  ),

  // 0x0728 Sadhe (right-join-only)
  makeGlyph(
    0x0728,
    "isolated",
    [
      [
        [0.0, -0.52],
        [-0.26, -0.22],
        [-0.14, 0.04],
        [-0.46, 0.24],
        [-0.74, 0.34],
      ],
    ],
    {
      top: [-0.34, -0.84],
      bottom: [-0.4, 0.54],
      advanceWidth: 0.88,
    }
  ),

  // 0x0729 Qoph (dual-joining)
  makeGlyph(
    0x0729,
    "isolated",
    [
      [
        [0.0, -0.32],
        [-0.26, -0.54],
        [-0.56, -0.28],
        [-0.36, 0.0],
        [-0.84, 0.0],
      ],
    ],
    {
      top: [-0.38, -0.86],
      bottom: [-0.4, 0.38],
      advanceWidth: 0.94,
    }
  ),

  // 0x072A Rish (right-join-only, inherent dot above)
  makeGlyph(
    0x072a,
    "isolated",
    [
      [
        [0.0, -0.48],
        [-0.16, -0.1],
        [-0.46, 0.0],
        [-0.76, -0.04],
      ],
    ],
    {
      top: [-0.36, -0.82],
      bottom: [-0.4, 0.36],
      inherentDiacritics: ["above"],
      advanceWidth: 0.88,
    }
  ),
  makeGlyph(
    0x072a,
    "final",
    [
      [
        [0.0, 0.0],
        [-0.22, -0.44],
        [-0.45, -0.04],
        [-0.78, 0.0],
      ],
    ],
    {
      joinIn: [0.0, 0.0],
      top: [-0.38, -0.82],
      bottom: [-0.4, 0.36],
      inherentDiacritics: ["above"],
      advanceWidth: 0.85,
    }
  ),

  // 0x072B Shin (dual-joining)
  makeGlyph(
    0x072b,
    "isolated",
    [
      [
        [0.0, -0.34],
        [-0.24, -0.54],
        [-0.48, -0.22],
        [-0.74, -0.52],
        [-0.94, -0.16],
        [-0.72, 0.0],
      ],
    ],
    {
      top: [-0.46, -0.86],
      bottom: [-0.46, 0.38],
      advanceWidth: 1.05,
    }
  ),
  makeGlyph(
    0x072b,
    "initial",
    [
      [
        [0.0, -0.34],
        [-0.24, -0.52],
        [-0.48, -0.18],
        [-0.72, -0.46],
        [-0.88, 0.0],
        [-1.02, 0.0],
      ],
    ],
    {
      joinOut: [-1.02, 0.0],
      top: [-0.48, -0.86],
      bottom: [-0.48, 0.38],
      advanceWidth: 1.05,
    }
  ),

  // 0x072C Taw (right-join-only)
  makeGlyph(
    0x072c,
    "isolated",
    [
      [
        [-0.08, -1.02],
        [-0.14, -0.1],
        [-0.44, 0.0],
        [-0.72, -0.22],
        [-0.46, -0.42],
        [-0.16, -0.18],
      ],
    ],
    {
      top: [-0.38, -1.2],
      bottom: [-0.38, 0.38],
      advanceWidth: 0.88,
    }
  ),
];

/**
 * Western Syriac Zow'e vowel marks and Seyome diacritics centered around (0, 0)
 * in authentic NotoSansSyriacWestern UPM scale.
 */
export const SERTO_DIACRITIC_TEMPLATES: readonly DiacriticTemplate[] = [
  // Pthoho above / below
  {
    codePoint: 0x0730,
    placement: "above",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.055, -0.03],
        [0.0, 0.04],
        [-0.055, -0.03],
      ]),
    ],
  },
  {
    codePoint: 0x0731,
    placement: "below",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.055, 0.03],
        [0.0, -0.04],
        [-0.055, 0.03],
      ]),
    ],
  },
  // Zqofo above / below
  {
    codePoint: 0x0733,
    placement: "above",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.05, -0.04],
        [-0.01, -0.04],
        [-0.04, 0.03],
        [0.04, 0.03],
      ]),
    ],
  },
  {
    codePoint: 0x0734,
    placement: "below",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.05, -0.04],
        [-0.01, -0.04],
        [-0.04, 0.03],
        [0.04, 0.03],
      ]),
    ],
  },
  // Rboso above / below
  {
    codePoint: 0x0736,
    placement: "above",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.055, -0.03],
        [-0.045, 0.0],
        [0.055, 0.04],
      ]),
    ],
  },
  {
    codePoint: 0x0737,
    placement: "below",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.055, -0.03],
        [-0.045, 0.0],
        [0.055, 0.04],
      ]),
    ],
  },
  // Hboso above / below
  {
    codePoint: 0x073a,
    placement: "above",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.04, -0.045],
        [0.04, 0.04],
        [-0.04, 0.04],
        [-0.04, -0.045],
      ]),
    ],
  },
  {
    codePoint: 0x073b,
    placement: "below",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.04, -0.045],
        [0.04, 0.04],
        [-0.04, 0.04],
        [-0.04, -0.045],
      ]),
    ],
  },
  // Esoso above / below
  {
    codePoint: 0x073d,
    placement: "above",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.045, -0.03],
        [0.0, 0.045],
        [-0.045, -0.03],
      ]),
    ],
  },
  {
    codePoint: 0x073e,
    placement: "below",
    kind: "vowel_mark",
    strokes: [
      pts([
        [0.045, 0.03],
        [0.0, -0.045],
        [-0.045, 0.03],
      ]),
    ],
  },
  // Seyome (plural double dot above)
  {
    codePoint: 0x0308,
    placement: "above",
    kind: "double_dot",
    strokes: [
      pts([
        [0.045, 0.0],
        [0.045, 0.01],
      ]),
      pts([
        [-0.045, 0.0],
        [-0.045, 0.01],
      ]),
    ],
  },
];

const GLYPH_MAP = new Map<string, GlyphTemplate>();
for (const template of SERTO_GLYPH_TEMPLATES) {
  GLYPH_MAP.set(`${template.codePoint}:${template.form}`, template);
}

const DIACRITIC_MAP = new Map<number, DiacriticTemplate>();
for (const diacritic of SERTO_DIACRITIC_TEMPLATES) {
  DIACRITIC_MAP.set(diacritic.codePoint, diacritic);
}

/**
 * Looks up a Serto glyph template by base Unicode codepoint and contextual form.
 * Falls back to the isolated form when a contextual variant is not yet authored.
 */
export function lookupGlyphTemplate(
  codePoint: number,
  form: SertoContextualForm
): { template: GlyphTemplate | null; usedFallback: boolean } {
  const exact = GLYPH_MAP.get(`${codePoint}:${form}`);
  if (exact) return { template: exact, usedFallback: false };
  const fallback = GLYPH_MAP.get(`${codePoint}:isolated`) ?? null;
  return { template: fallback, usedFallback: Boolean(fallback && form !== "isolated") };
}

export function lookupDiacriticTemplate(codePoint: number): DiacriticTemplate | null {
  return DIACRITIC_MAP.get(codePoint) ?? null;
}
