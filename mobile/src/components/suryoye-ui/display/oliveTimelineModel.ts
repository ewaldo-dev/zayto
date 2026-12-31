import {
  LOW_LEAP,
  LOW_STAMP,
  NEAR_STAMP_X,
  OLIVE_TIMELINES,
  type OliveBurstData,
  type OliveEase,
  type OlivePose,
  type OliveTimeline,
  type OliveTimelineName,
  type OliveTrack,
} from "./oliveTimelines";

export * from "./oliveTimelines";

/** Olives below this width stand close under the edge of the screen. */
const ROOMY_SIZE = 120;

/** Leaves of the figure in its 120 x 132 box: pivot, size, and angle at rest. */
export const OLIVE_LEAVES = {
  crestLeft: { x: 60, y: 39, length: 37, halfWidth: 4.6, angle: -150 },
  crestRight: { x: 60, y: 39, length: 41, halfWidth: 4.9, angle: -37 },
  armLeft: { x: 32, y: 80, length: 36, halfWidth: 4.8, angle: 148 },
  armRight: { x: 88, y: 80, length: 36, halfWidth: 4.8, angle: 32 },
} as const;

export type OliveLeafName = keyof typeof OLIVE_LEAVES;

const LEAP_LOW: OliveTimeline = {
  ...OLIVE_TIMELINES.leap,
  tracks: { ...OLIVE_TIMELINES.leap.tracks, ...LOW_LEAP },
};
const STAMP_LOW: OliveTimeline = {
  ...OLIVE_TIMELINES.stamp,
  tracks: { ...OLIVE_TIMELINES.stamp.tracks, ...LOW_STAMP },
};
const STAMP_NEAR: OliveTimeline = {
  ...OLIVE_TIMELINES.stamp,
  tracks: { ...OLIVE_TIMELINES.stamp.tracks, x: NEAR_STAMP_X },
};

export function resolveOliveTimeline(name: OliveTimelineName, size: number): OliveTimeline {
  if (name === "stamp") return size < ROOMY_SIZE ? STAMP_LOW : STAMP_NEAR;
  if (name === "leap" && size < ROOMY_SIZE) return LEAP_LOW;
  return OLIVE_TIMELINES[name];
}

/** Part of the full height that the pieces of a burst reach. */
export function resolveBurstRise(size: number): number {
  return size < ROOMY_SIZE ? 0.5 : 1;
}

function easeProgress(progress: number, ease: OliveEase | undefined): number {
  "worklet";
  switch (ease) {
    case "in":
      return progress * progress;
    case "out":
      return 1 - Math.pow(1 - progress, 3);
    case "rise":
      return 1 - (1 - progress) * (1 - progress);
    case "io":
      return 0.5 - 0.5 * Math.cos(Math.PI * progress);
    case "back": {
      // Soft start, then a little past the end and back.
      const rest = Math.pow(progress, 1.5) - 1;
      return 1 + 2.4 * Math.pow(rest, 3) + 1.4 * rest * rest;
    }
    case "spring":
      return 1 - Math.exp(-6 * progress) * Math.cos(3 * Math.PI * progress);
    case "step":
      return 0;
    default:
      return progress;
  }
}

/** Value of a track at `at` ms. Before the first and after the last key it stands still. */
export function sampleTrack(track: OliveTrack, at: number): number {
  "worklet";
  for (let index = 1; index < track.length; index += 1) {
    const [endAt, endValue, ease] = track[index];
    if (at < endAt) {
      const [startAt, startValue] = track[index - 1];
      const progress = Math.max(0, (at - startAt) / (endAt - startAt));
      return startValue + (endValue - startValue) * easeProgress(progress, ease);
    }
  }
  return track[track.length - 1][1];
}

export function samplePose(tracks: OliveTimeline["tracks"], at: number): OlivePose {
  "worklet";
  const valueOf = (track: OliveTrack | undefined, rest: number) =>
    track ? sampleTrack(track, at) : rest;
  return {
    x: valueOf(tracks.x, 0),
    y: valueOf(tracks.y, 0),
    stretch: valueOf(tracks.stretch, 1),
    lean: valueOf(tracks.lean, 0),
    perk: valueOf(tracks.perk, 0),
    sway: valueOf(tracks.sway, 0),
    raiseL: valueOf(tracks.raiseL, 0),
    raiseR: valueOf(tracks.raiseR, 0),
    joy: valueOf(tracks.joy, 0),
    eyes: valueOf(tracks.eyes, 1),
    look: valueOf(tracks.look, 0),
  };
}

export function oliveLeafAngle(name: OliveLeafName, pose: OlivePose): number {
  "worklet";
  const rest = OLIVE_LEAVES[name].angle;
  switch (name) {
    case "crestLeft":
      return rest + pose.perk + pose.sway;
    case "crestRight":
      return rest - pose.perk + pose.sway;
    case "armLeft":
      return rest + pose.raiseL;
    case "armRight":
      return rest - pose.raiseR;
  }
}

/** Place of one piece in px from the center of its stage. `rise` scales the height of a fall. */
export function pieceAt(burst: OliveBurstData, index: number, at: number, rise = 1) {
  "worklet";
  const [endX, endY, height, , endAngle, turn, delay, kind] = burst.pieces[index];
  // Not all pieces of a fall land at the same time.
  const life = burst.path === "fall" ? burst.life + (index % 3) * 100 : burst.life;
  const progress = Math.min(1, Math.max(0, (at - burst.at - delay) / life));
  const opacity = progress === 0 ? 0 : 1;

  if (burst.path === "bloom") {
    const rest = progress - 1;
    const open = 1 + 4.2 * Math.pow(rest, 3) + 3.2 * rest * rest;
    return {
      x: endX * open,
      y: burst.startY + (endY - burst.startY) * open,
      rotate: endAngle - turn * (1 - easeProgress(progress, "out")),
      opacity,
    };
  }

  const out = 1 - Math.pow(1 - progress, 2.2);
  const flutter =
    kind === 2 || progress === 1
      ? 0
      : Math.sin(progress * Math.PI * 4) * 14 * progress * (1 - progress);
  const arc = height * rise * 4 * out * (1 - out) * (1.35 - 0.35 * progress);
  return {
    x: endX * out + flutter,
    y: burst.startY + (endY - burst.startY) * progress * progress - arc,
    rotate: endAngle - turn * (1 - out),
    opacity,
  };
}
