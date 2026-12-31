import fs from "node:fs";
import path from "node:path";
import React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { ResultHero, ResultSummaryLayout } from "@suryoye-ui";
import {
  GOAL_BURST,
  LEVEL_UP_TRACKS,
  OLIVE_LEAVES,
  OLIVE_TIMELINES,
  oliveLeafAngle,
  type OlivePose,
  type OliveTimelineName,
  pieceAt,
  resolveBurstRise,
  resolveOliveTimeline,
  samplePose,
  sampleTrack,
  SEAL_TRACKS,
  WREATH_BURST,
} from "../../../src/components/suryoye-ui/display/oliveTimelineModel";
import { resolveOliveSize } from "../../../src/theme/layout";
import { ExamReportLayout } from "../../../src/features/exam/components/ExamReportLayout";

const NAMES = Object.keys(OLIVE_TIMELINES) as OliveTimelineName[];
const STANDING = NAMES.filter((name) => name !== "peek");
const FRAME_MS = 1000 / 60;

/** Every pose of a timeline, one per step. */
function posesOf(name: OliveTimelineName, size = 144, stepMs = 5) {
  const { duration, tracks } = resolveOliveTimeline(name, size);
  return Array.from({ length: Math.ceil(duration / stepMs) + 1 }, (_, index) => ({
    at: index * stepMs,
    pose: samplePose(tracks, index * stepMs),
  }));
}

/** Tips of the leaves and the stalk in px, relative to the center of the disc. */
function tipsOf(pose: OlivePose, size: number) {
  const scale = size / 120;
  const lean = (pose.lean * Math.PI) / 180;
  const stretchX = 1 + (1 - pose.stretch) * 0.75;
  const leaves = (Object.keys(OLIVE_LEAVES) as (keyof typeof OLIVE_LEAVES)[]).map((name) => {
    const leaf = OLIVE_LEAVES[name];
    const angle = (oliveLeafAngle(name, pose) * Math.PI) / 180;
    return [leaf.x + Math.cos(angle) * leaf.length, leaf.y + Math.sin(angle) * leaf.length];
  });
  return [[60, 23], ...leaves].map(([x, y]) => {
    const dx = (x - 60) * stretchX;
    const dy = (y - 119) * pose.stretch;
    return {
      x: (dx * Math.cos(lean) - dy * Math.sin(lean) + pose.x) * scale,
      y: 37 + (dx * Math.sin(lean) + dy * Math.cos(lean) + pose.y) * scale,
    };
  });
}

describe("olive timelines", () => {
  test.each(NAMES)("%s has rising keys that end within its duration of at most 1.9 s", (name) => {
    for (const size of [96, 120, 144]) {
      const { duration, tracks } = resolveOliveTimeline(name, size);
      expect(duration).toBeLessThanOrEqual(1900);
      for (const track of Object.values(tracks)) {
        const times = track.map(([at]) => at);
        expect(times[0]).toBe(0);
        expect(times).toEqual([...times].sort((a, b) => a - b));
        expect(new Set(times).size).toBe(times.length);
        expect(times.at(-1)).toBeLessThanOrEqual(duration);
      }
    }
  });

  test("the seal and level-up tracks end within 1.9 s too", () => {
    for (const track of [...Object.values(SEAL_TRACKS), ...Object.values(LEVEL_UP_TRACKS)]) {
      expect(track.at(-1)?.[0]).toBeLessThanOrEqual(1900);
    }
  });

  test.each(NAMES)("%s starts visible, stays finite, and rests in its last pose", (name) => {
    const poses = posesOf(name);
    expect(poses[0].pose.stretch).toBeGreaterThanOrEqual(0.8);
    for (const { pose } of poses) {
      expect(Object.values(pose).every(Number.isFinite)).toBe(true);
    }
    const { duration, tracks } = resolveOliveTimeline(name, 144);
    expect(samplePose(tracks, duration)).toEqual(samplePose(tracks, duration + 5000));
    expect(samplePose(tracks, duration)).toMatchObject({ stretch: 1, lean: 0, eyes: 1 });
  });

  test.each([
    ["hop", 440],
    ["leap", 520],
    ["stamp", 420],
  ] as const)("%s lands at %i ms", (name, landing) => {
    const { tracks } = resolveOliveTimeline(name, 144);
    expect(sampleTrack(tracks.y ?? [], landing - FRAME_MS)).toBeLessThan(-1);
    expect(sampleTrack(tracks.y ?? [], landing)).toBe(0);
  });

  test.each(STANDING)("%s never sinks into the ground and is stretched in the air", (name) => {
    let squashedInAirMs = 0;
    for (const { pose } of posesOf(name, 144, 1)) {
      expect(pose.y).toBeLessThanOrEqual(0);
      squashedInAirMs = pose.y < -2 && pose.stretch < 0.9 ? squashedInAirMs + 1 : 0;
      expect(squashedInAirMs).toBeLessThanOrEqual(20);
    }
  });

  test.each(STANDING)("%s keeps its feet still on the ground", (name) => {
    const poses = posesOf(name, 96);
    poses.slice(1).forEach(({ pose }, index) => {
      const before = poses[index].pose;
      if (pose.y === 0 && before.y === 0) expect(pose.x).toBeCloseTo(before.x, 1);
    });
  });

  test("the crest of the small leap opens less wide on landing", () => {
    const perkAt = (size: number) =>
      samplePose(resolveOliveTimeline("leap", size).tracks, 555).perk;
    expect([perkAt(96), perkAt(144)]).toEqual([20, 28]);
  });

  test.each(STANDING.flatMap((name) => [[name, 96] as const, [name, 144] as const]))(
    "%s at size %i holds its crouch long enough to see before it takes off",
    (name, size) => {
      const poses = posesOf(name, size, 1);
      const takeOff = poses.findIndex(({ pose }) => pose.y < 0);
      const crouch = poses.slice(0, takeOff).map(({ pose }) => pose.stretch);
      const deepest = Math.min(...crouch);
      expect(crouch.filter((stretch) => stretch < deepest + 0.03).length).toBeGreaterThanOrEqual(
        50
      );
    }
  );

  test.each([
    [96, 320],
    [120, 320],
    [144, 344],
  ])("stamp at size %i stays inside a %i px screen", (size, width) => {
    const right = Math.max(
      ...posesOf("stamp", size).flatMap(({ pose }) => tipsOf(pose, size).map((tip) => tip.x))
    );
    expect(right).toBeLessThanOrEqual(width / 2);
  });

  test("the smile never changes with open eyes halfway a blink", () => {
    for (const name of ["wave", "hop", "sway", "stamp"] as const) {
      const joy = OLIVE_TIMELINES[name].tracks.joy ?? [];
      const calmAt = joy.find(([at, value]) => at > 0 && value === 0)?.[0] ?? 0;
      const { tracks } = resolveOliveTimeline(name, 144);
      expect(samplePose(tracks, calmAt).eyes).toBeCloseTo(0.08);
    }
  });
});

describe("olive pieces", () => {
  test("the goal burst has 8 pieces and the wreath 11", () => {
    expect(GOAL_BURST.pieces).toHaveLength(8);
    expect(WREATH_BURST.pieces).toHaveLength(11);
  });

  test.each([
    ["goal burst", GOAL_BURST],
    ["wreath", WREATH_BURST],
  ])("%s pieces are hidden before they start and still in the end", (_name, burst) => {
    burst.pieces.forEach((_piece, index) => {
      expect(pieceAt(burst, index, burst.at).opacity).toBe(0);
      const end = pieceAt(burst, index, 1800);
      expect(end.opacity).toBe(1);
      expect(pieceAt(burst, index, 9000)).toEqual(end);
      expect([end.x, end.y]).toEqual([burst.pieces[index][0], burst.pieces[index][1]]);
    });
  });

  test("goal pieces never fall over the title and fly half as high on a small screen", () => {
    GOAL_BURST.pieces.forEach((_piece, index) => {
      for (let at = GOAL_BURST.at; at <= 1800; at += 5) {
        expect(pieceAt(GOAL_BURST, index, at).y).toBeLessThanOrEqual(44);
      }
    });
    const highest = (rise: number) =>
      Math.min(
        ...GOAL_BURST.pieces.flatMap((_piece, index) =>
          Array.from({ length: 200 }, (_, step) => pieceAt(GOAL_BURST, index, step * 9, rise).y)
        )
      );
    expect(highest(0.5)).toBeGreaterThan(highest(1) + 15);
  });
});

test("the animation data uses no randomness and no wall clock", () => {
  const display = path.resolve(__dirname, "../../../src/components/suryoye-ui/display");
  for (const file of ["oliveTimelines.ts", "oliveTimelineModel.ts"]) {
    expect(fs.readFileSync(path.join(display, file), "utf8")).not.toMatch(/Math\.random|Date/);
  }
});

const mockUseWindowDimensions = jest.fn();
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));

const SESSION_TIMELINES = ["wave", "hop", "sway", "leap"] as const;

/** Highest point of the olive and its burst in px above the center of the badge. */
function heightAbove(
  timelines: readonly ("stamp" | (typeof SESSION_TIMELINES)[number])[],
  size: number
) {
  const tips = timelines.flatMap((name) =>
    posesOf(name, size).flatMap(({ pose }) => tipsOf(pose, size).map((tip) => tip.y))
  );
  const pieces = GOAL_BURST.pieces.flatMap((piece, index) =>
    posesOf("leap", size).map(
      ({ at }) => pieceAt(GOAL_BURST, index, at, resolveBurstRise(size)).y - piece[3] / 2
    )
  );
  return -Math.min(...tips, ...(timelines.includes("leap") ? pieces : []));
}

const hero = <ResultHero icon={null} title="Klaar" size="md" />;

describe.each([
  [844, 1, 144],
  [780, 1.3, 144],
  [720, 1, 120],
  [640, 1, 96],
  [844, 2, 96],
])("a window %i high with font scale %d", (height, fontScale, size) => {
  test.each([
    [
      "summary",
      SESSION_TIMELINES,
      "result-summary-scroll",
      <ResultSummaryLayout key="summary" hero={hero} actions={null} />,
    ],
    [
      "exam report",
      ["stamp"] as const,
      "exam-report-scroll",
      <ExamReportLayout key="exam" hero={hero} pillarScoreCard={null} actions={null} />,
    ],
  ])(`%s has room for the olive of ${size} px`, async (_name, timelines, scrollId, layout) => {
    mockUseWindowDimensions.mockReturnValue({ width: 390, height, fontScale, scale: 2 });
    expect(resolveOliveSize(height, fontScale)).toBe(size);
    const view = await render(layout);
    const content = view.getByTestId(scrollId).props.contentContainerStyle;
    const badge = view.getByText("Klaar").parent?.children[0];
    const badgeHeight = StyleSheet.flatten(
      typeof badge === "object" ? badge.props.style : undefined
    ).height;
    const room = StyleSheet.flatten(content).paddingTop + badgeHeight / 2;
    expect(room).toBeGreaterThanOrEqual(heightAbove(timelines, size));
  });
});
