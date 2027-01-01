/** Curve of the segment that ends at a key. No name means linear. */
export type OliveEase = "in" | "out" | "rise" | "io" | "back" | "spring" | "step";
export type OliveKey = readonly [at: number, value: number, ease?: OliveEase];
export type OliveTrack = readonly OliveKey[];

/** Lengths in figure units (1/120 of the width), angles in degrees. */
export interface OlivePose {
  x: number;
  y: number;
  /** Scale in height; the width follows, so the olive keeps its volume. */
  stretch: number;
  lean: number;
  /** Both crest leaves up. */
  perk: number;
  /** Both crest leaves turned the same way. */
  sway: number;
  raiseL: number;
  raiseR: number;
  /** 1 shows the laughing face. */
  joy: number;
  /** Scale in height of the open eyes, for the blink. */
  eyes: number;
  /** Eyes to the side. */
  look: number;
}

export interface OliveTimeline {
  duration: number;
  tracks: Partial<Record<keyof OlivePose, OliveTrack>>;
}

export type OliveTimelineName = "hop" | "wave" | "sway" | "leap" | "stamp" | "peek";

/** End x, end y, rise, size, end angle, turn, delay in ms, kind (0 leaf, 1 leaf back, 2 olive, 3 saffron leaf). */
export type OlivePiece = readonly [
  endX: number,
  endY: number,
  rise: number,
  size: number,
  endAngle: number,
  turn: number,
  delay: number,
  kind: number,
];

export interface OliveBurstData {
  /** Pieces fall to the ground, or open like a flower and stay there. */
  path: "fall" | "bloom";
  at: number;
  life: number;
  startY: number;
  pieces: readonly OlivePiece[];
}

// prettier-ignore
export const OLIVE_TIMELINES: Record<OliveTimelineName, OliveTimeline> = {
  hop: {
    duration: 1300,
    tracks: {
      y: [
        [0, 0], [110, 0], [275, -24, "rise"], [440, 0, "in"], [1300, 0],
      ],
      stretch: [
        [0, 0.9], [70, 0.78, "io"], [110, 0.78], [150, 1.12, "out"], [275, 1, "io"],
        [440, 1.08, "in"], [490, 0.82, "out"], [980, 1, "spring"],
      ],
      perk: [
        [0, 0], [100, 9, "io"], [215, -22, "out"], [335, -4, "io"], [470, 24, "out"],
        [550, -14, "io"], [1080, 0, "spring"],
      ],
      raiseL: [
        [0, 0], [100, -20, "io"], [285, 62, "back"], [455, 72, "io"], [560, 30, "out"],
        [1080, 10, "spring"],
      ],
      raiseR: [
        [0, 0], [115, -20, "io"], [300, 62, "back"], [470, 72, "io"], [575, 30, "out"],
        [1100, 10, "spring"],
      ],
      joy: [
        [0, 0], [110, 1, "step"], [900, 0, "step"],
      ],
      eyes: [
        [0, 1], [899, 1], [900, 0.08, "step"], [990, 1, "out"],
      ],
    },
  },
  wave: {
    duration: 1400,
    tracks: {
      y: [
        [0, 0], [90, 0], [220, -12, "rise"], [350, 0, "in"], [1400, 0],
      ],
      stretch: [
        [0, 0.9], [55, 0.83, "io"], [90, 0.83], [140, 1.08, "out"], [350, 1.03, "io"],
        [400, 0.92, "out"], [820, 1, "spring"],
      ],
      lean: [
        [0, 0], [190, 0], [430, -9, "io"], [1040, -9], [1280, 0, "io"],
      ],
      sway: [
        [0, 0], [260, 0], [450, 10, "out"], [650, -4, "io"], [830, 4, "io"], [1040, 1, "io"],
        [1400, 0, "spring"],
      ],
      perk: [
        [0, 0], [90, 8, "io"], [200, -16, "out"], [390, 16, "out"], [900, 0, "spring"],
      ],
      raiseL: [
        [0, 0], [90, -12, "io"], [230, 24, "out"], [500, -12, "io"], [1280, 10, "io"],
      ],
      raiseR: [
        [0, 0], [110, -16, "io"], [350, 78, "back"], [480, 24, "io"], [620, 80, "io"],
        [760, 26, "io"], [900, 78, "io"], [1060, 34, "io"], [1360, 10, "io"],
      ],
      joy: [
        [0, 0], [150, 1, "step"], [1060, 0, "step"],
      ],
      eyes: [
        [0, 1], [1059, 1], [1060, 0.08, "step"], [1150, 1, "out"],
      ],
    },
  },
  sway: {
    duration: 1400,
    tracks: {
      y: [
        [0, 0], [90, 0], [200, -9, "rise"], [310, 0, "in"], [370, 0], [475, -9, "rise"],
        [580, 0, "in"], [640, 0], [730, -7, "rise"], [820, 0, "in"], [1400, 0],
      ],
      x: [
        [0, 0], [90, 0], [310, -11], [370, -11], [580, 11], [640, 11],
        [820, 0], [1400, 0],
      ],
      stretch: [
        [0, 0.9], [55, 0.83, "io"], [90, 0.83], [140, 1.07, "out"], [310, 1.03, "io"],
        [345, 0.88, "out"], [400, 1.05, "io"], [580, 1.03, "io"], [615, 0.88, "out"],
        [670, 1.04, "io"], [820, 1.02, "io"], [860, 0.9, "out"], [1240, 1, "spring"],
      ],
      lean: [
        [0, 0], [90, 0], [310, -12, "io"], [370, -12], [580, 12, "io"], [640, 12],
        [820, -4, "io"], [1180, 0, "spring"],
      ],
      sway: [
        [0, 0], [130, 0], [370, 16, "io"], [640, -16, "io"], [880, 10, "io"], [1300, 0, "spring"],
      ],
      perk: [
        [0, 0], [90, 8, "io"], [190, -14, "out"], [350, 12, "out"], [900, 2, "io"],
        [1200, 0, "io"],
      ],
      raiseL: [
        [0, 0], [90, -14, "io"], [330, 72, "back"], [600, 6, "io"], [830, 46, "io"],
        [1240, 10, "spring"],
      ],
      raiseR: [
        [0, 0], [90, -14, "io"], [330, 6, "io"], [600, 72, "io"], [830, 34, "io"],
        [1260, 10, "spring"],
      ],
      joy: [
        [0, 0], [120, 1, "step"], [1000, 0, "step"],
      ],
      eyes: [
        [0, 1], [999, 1], [1000, 0.08, "step"], [1090, 1, "out"],
      ],
    },
  },
  leap: {
    duration: 1800,
    tracks: {
      y: [
        [0, 0], [130, 0], [325, -34, "rise"], [520, 0, "in"], [640, 0], [750, -14, "rise"],
        [860, 0, "in"], [1800, 0],
      ],
      stretch: [
        [0, 0.88], [90, 0.68, "io"], [130, 0.68], [185, 1.12, "out"], [325, 1, "io"],
        [520, 1.1, "in"], [575, 0.74, "out"], [640, 0.84, "io"], [685, 1.08, "out"],
        [860, 1.03, "io"], [910, 0.88, "out"], [1400, 1, "spring"],
      ],
      perk: [
        [0, 0], [130, 14, "io"], [245, -26, "out"], [390, 0, "io"], [555, 28, "out"],
        [640, -18, "io"], [780, 10, "io"], [900, 20, "io"], [1480, 4, "spring"],
      ],
      raiseL: [
        [0, 0], [130, -30, "io"], [330, 68, "back"], [540, 80, "io"], [650, 30, "io"],
        [790, 72, "back"], [1040, 54, "io"], [1240, 74, "io"], [1540, 64, "io"],
      ],
      raiseR: [
        [0, 0], [130, -30, "io"], [340, 68, "back"], [550, 80, "io"], [660, 30, "io"],
        [805, 72, "back"], [1060, 54, "io"], [1260, 74, "io"], [1560, 64, "io"],
      ],
      joy: [
        [0, 0], [130, 1, "step"],
      ],
    },
  },
  stamp: {
    duration: 1900,
    tracks: {
      x: [
        [0, 0], [640, 0], [900, 86], [1900, 86],
      ],
      y: [
        [0, 0], [120, 0], [285, -18, "rise"], [420, 0, "in"], [640, 0], [770, -14, "rise"],
        [900, 0, "in"], [1900, 0],
      ],
      stretch: [
        [0, 0.88], [80, 0.74, "io"], [120, 0.74], [170, 1.13, "out"], [290, 1.02, "io"],
        [420, 1.14, "in"], [455, 0.68, "out"], [580, 0.74, "io"], [680, 1.12, "out"],
        [900, 1.04, "io"], [950, 0.86, "out"], [1380, 1, "spring"],
      ],
      lean: [
        [0, 0], [620, 0], [770, 12, "io"], [940, -7, "io"], [1320, 0, "spring"],
      ],
      perk: [
        [0, 0], [120, 14, "io"], [235, -26, "out"], [345, 0, "io"], [455, 22, "out"],
        [560, -20, "io"], [770, -12, "io"], [940, 20, "out"], [1480, 0, "spring"],
      ],
      sway: [
        [0, 0], [640, 0], [790, -20, "io"], [960, 14, "out"], [1460, 0, "spring"],
      ],
      raiseL: [
        [0, 0], [120, -24, "io"], [305, 66, "back"], [470, 80, "io"], [640, 20, "io"],
        [900, -10, "io"], [1340, -32, "spring"],
      ],
      raiseR: [
        [0, 0], [120, -24, "io"], [305, 66, "back"], [470, 80, "io"], [640, 20, "io"],
        [920, 40, "io"], [1280, 10, "io"], [1460, 76, "back"], [1600, 60, "io"], [1740, 70, "io"],
      ],
      joy: [
        [0, 0], [110, 1, "step"], [1000, 0, "step"], [1400, 1, "step"],
      ],
      eyes: [
        [0, 1], [999, 1], [1000, 0.08, "step"], [1090, 1, "out"],
      ],
      look: [
        [0, 0], [1000, -4, "step"],
      ],
    },
  },
  peek: {
    duration: 1900,
    tracks: {
      y: [
        [0, 74], [110, 74], [250, 11, "out"], [410, 11], [480, 20, "io"], [660, -7, "back"],
        [1900, -7],
      ],
      stretch: [
        [0, 1], [410, 1], [480, 0.88, "io"], [560, 1.14, "out"], [700, 0.94, "io"],
        [1100, 1, "spring"],
      ],
      perk: [
        [0, 0], [250, 16, "io"], [400, 0, "io"], [480, 10, "io"], [570, -24, "out"],
        [710, 22, "io"], [1240, 0, "spring"],
      ],
      sway: [
        [0, 0], [800, 0], [960, 9, "io"], [1140, -9, "io"], [1320, 6, "io"], [1740, 0, "spring"],
      ],
      lean: [
        [0, 0], [800, 0], [960, -6, "io"], [1140, 6, "io"], [1320, -3, "io"], [1660, 0, "spring"],
      ],
      raiseL: [
        [0, -30], [480, -30], [660, 74, "back"], [960, 50, "io"], [1140, 78, "io"],
        [1340, 56, "io"], [1640, 66, "io"],
      ],
      raiseR: [
        [0, -30], [480, -30], [680, 74, "back"], [960, 78, "io"], [1140, 50, "io"],
        [1340, 78, "io"], [1640, 66, "io"],
      ],
      look: [
        [0, 0], [230, -3.5, "io"], [310, -3.5], [370, 3.5, "io"], [430, 0, "io"],
      ],
      joy: [
        [0, 0], [560, 1, "step"],
      ],
    },
  },
};

/** Lower first jump and calmer crest for the small olive, which has less free space above it. */
// prettier-ignore
export const LOW_LEAP = {
  y: [
    [0, 0], [130, 0], [325, -27.2, "rise"], [520, 0, "in"], [640, 0], [750, -14, "rise"],
    [860, 0, "in"], [1800, 0],
  ],
  perk: [
    [0, 0], [130, 14, "io"], [245, -26, "out"], [390, 0, "io"], [555, 20, "out"],
    [640, -18, "io"], [780, 10, "io"], [900, 20, "io"], [1480, 4, "spring"],
  ],
} satisfies OliveTimeline["tracks"];

/** Lower jumps for the small olive on a passed script exam, close under the top edge. */
// prettier-ignore
export const LOW_STAMP = {
  y: [
    [0, 0], [120, 0], [285, -16, "rise"], [420, 0, "in"], [640, 0], [770, -9, "rise"],
    [900, 0, "in"], [1900, 0],
  ],
  stretch: [
    [0, 0.88], [80, 0.74, "io"], [120, 0.74], [170, 1.13, "out"], [290, 1.02, "io"],
    [420, 1.1, "in"], [455, 0.68, "out"], [580, 0.74, "io"], [680, 1.12, "out"],
    [900, 1.04, "io"], [950, 0.86, "out"], [1380, 1, "spring"],
  ],
  perk: [
    [0, 0], [120, 14, "io"], [235, -26, "out"], [345, 0, "io"], [455, 8, "out"],
    [560, -20, "io"], [770, -12, "io"], [940, 12, "out"], [1480, 0, "spring"],
  ],
} satisfies OliveTimeline["tracks"];

/** Shorter step beside the seal for the olives that are wider than the smallest one. */
// prettier-ignore
export const NEAR_STAMP_X: OliveTrack = [[0, 0], [640, 0], [900, 74], [1900, 74]];

/** Seal of a passed exam: pressed under the olive, seen when it hops away. */
// prettier-ignore
export const SEAL_TRACKS = {
  opacity: [
    [0, 0], [419, 0], [420, 1, "step"],
  ],
  scale: [
    [0, 0.66], [420, 0.66], [530, 1.1, "out"], [640, 0.97, "io"], [760, 1, "io"],
  ],
  ringScale: [
    [0, 1.05], [470, 1.05], [900, 1.5, "out"],
  ],
  ringOpacity: [
    [0, 0], [469, 0], [470, 0.55, "step"], [900, 0, "out"],
  ],
} satisfies Record<string, OliveTrack>;

// prettier-ignore
export const LEVEL_UP_TRACKS = {
  backdropOpacity: [[0, 0], [140, 1]],
  badgeScale: [
    [0, 0.3], [260, 1.12, "out"], [400, 0.97, "io"], [560, 1, "io"],
  ],
  badgeOpacity: [
    [0, 0], [90, 1],
  ],
  raysOpacity: [
    [0, 0], [130, 0], [520, 1, "out"],
  ],
  raysRotate: [
    [0, -20], [1900, 0, "out"],
  ],
  textOpacity: [
    [0, 0], [120, 0], [360, 1, "out"],
  ],
  textY: [
    [0, 14], [120, 14], [480, 0, "out"],
  ],
} satisfies Record<string, OliveTrack>;

/** Flies up behind the olive when the daily goal is reached and lands beside it. */
// prettier-ignore
export const GOAL_BURST: OliveBurstData = {
  path: "fall",
  at: 235,
  life: 1000,
  startY: -34,
  pieces: [
    [-104, 37, 30, 20, -18, -360, 0, 0],
    [-86, 37, 52, 12, 20, 180, 10, 2],
    [-70, 38, 44, 18, -22, -200, 60, 1],
    [-54, 37, 34, 18, 8, -180, 90, 0],
    [56, 38, 38, 18, -34, 200, 40, 1],
    [72, 37, 46, 12, -24, -180, 30, 2],
    [88, 38, 30, 20, -6, 360, 20, 0],
    [105, 37, 26, 18, -40, 180, 0, 1],
  ],
};

/** Opens from behind the level badge, bottom first, and stays as a wreath. */
// prettier-ignore
export const WREATH_BURST: OliveBurstData = {
  path: "bloom",
  at: 480,
  life: 700,
  startY: 0,
  pieces: [
    [-28, 77, 0, 30, -205, 120, 45, 0],
    [-56, 60, 0, 29, -182, 120, 90, 1],
    [-75, 33, 0, 27, -159, 120, 135, 0],
    [-82, 1, 0, 25, -136, 120, 180, 1],
    [-76, -31, 0, 22, -113, 120, 225, 0],
    [0, 84, 0, 15, 90, 180, 270, 2],
    [28, 77, 0, 30, -33, -120, 45, 0],
    [56, 60, 0, 29, -56, -120, 90, 1],
    [75, 33, 0, 27, -79, -120, 135, 0],
    [82, 1, 0, 25, -102, -120, 180, 1],
    [76, -31, 0, 22, -125, -120, 225, 0],
  ],
};
