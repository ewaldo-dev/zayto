import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Ellipse, Path } from "react-native-svg";
import type { SuryoyeTheme } from "@/theme/colors";
import {
  OLIVE_LEAVES,
  oliveLeafAngle,
  type OliveLeafName,
  type OlivePose,
  type OliveTimeline,
  samplePose,
} from "./oliveTimelineModel";

/** `parked` waits at the first frame until it may play; `still` shows the end pose. */
export type OlivePlayback = "play" | "parked" | "still";

/** The one clock of a celebration: it runs to `duration` once and then stands still. */
export function useOliveClock(duration: number, playback: OlivePlayback): SharedValue<number> {
  const reducedMotion = useReducedMotion();
  const isStill = reducedMotion || playback === "still";
  const clock = useSharedValue(isStill ? duration : 0);

  useEffect(() => {
    clock.set(isStill ? duration : 0);
    if (!isStill && playback === "play") {
      clock.set(withTiming(duration, { duration, easing: Easing.linear }));
    }
    return () => cancelAnimation(clock);
  }, [clock, duration, isStill, playback]);

  return clock;
}

const BOX_WIDTH = 120;
const BOX_HEIGHT = 132;
/** Feet, and the point around which the body leans and stretches. */
const GROUND_Y = 119;
/** Keeps rounded ends and stretched edges inside their drawing. */
const PADDING = 3;
/** Below this the level badge is still too small to hide the olive behind it. */
const HIDDEN_BELOW_Y = 70;

/** Height of the ground in px from the center: on the disc, or behind the edge of a badge. */
const GROUND_FROM_CENTER = { disc: 37, badge: -43 };

type Box = readonly [x: number, y: number, width: number, height: number];

const BODY_BOX: Box = [30, 21, 60, 90];
const FEET_BOX: Box = [41, 109, 38, 10];
const EYES_BOX: Box = [45, 69, 30, 12];
const MOUTH_BOX: Box = [53, 82, 14, 7];
const LAUGH_BOX: Box = [43, 69, 34, 25];
/** A circle that is flattened, because a rounded View cannot be an ellipse. */
const SHADOW = { y: 122, radius: 25, flatness: 3.6 / 25 };

/** Places a tight drawing in the box of the figure, or in a parent that starts at `origin`. */
function Part({
  box: [x, y, width, height],
  scale,
  origin = [0, 0],
  children,
}: React.PropsWithChildren<{ box: Box; scale: number; origin?: readonly [number, number] }>) {
  const viewBox = [x - PADDING, y - PADDING, width + 2 * PADDING, height + 2 * PADDING];
  return (
    <Svg
      width={viewBox[2] * scale}
      height={viewBox[3] * scale}
      viewBox={viewBox.join(" ")}
      style={[
        styles.part,
        { left: (viewBox[0] - origin[0]) * scale, top: (viewBox[1] - origin[1]) * scale },
      ]}
    >
      {children}
    </Svg>
  );
}

interface MovingPartProps {
  pose: SharedValue<OlivePose>;
  scale: number;
  theme: SuryoyeTheme;
}

export function leafPaths(length: number, halfWidth: number) {
  const tip = `${length} 0`;
  const near = length * 0.22;
  const far = length * 0.68;
  const lowerEdge = `M0 0 C${near} ${halfWidth * 1.25} ${far} ${halfWidth * 1.2} ${tip}`;
  return {
    leaf:
      `M0 0 C${near} ${-halfWidth * 1.25} ${far} ${-halfWidth * 1.2} ${tip} ` +
      `C${far} ${halfWidth * 1.2} ${near} ${halfWidth * 1.25} 0 0 Z`,
    lowerHalf:
      `${lowerEdge} C${length * 0.6} ${halfWidth * 0.28} ` +
      `${length * 0.3} ${halfWidth * 0.22} 0 0 Z`,
  };
}

function Leaf({ name, pose, scale, theme }: MovingPartProps & { name: OliveLeafName }) {
  const { x, y, length, halfWidth } = OLIVE_LEAVES[name];
  const box: Box = [0, -halfWidth, length, 2 * halfWidth];
  const paths = leafPaths(length, halfWidth);
  const turn = useAnimatedStyle(() => ({
    transform: [{ rotate: `${oliveLeafAngle(name, pose.value)}deg` }],
  }));
  return (
    <Animated.View
      style={[
        styles.part,
        {
          left: (x - PADDING) * scale,
          top: (y - halfWidth - PADDING) * scale,
          width: (length + 2 * PADDING) * scale,
          height: 2 * (halfWidth + PADDING) * scale,
          transformOrigin: [PADDING * scale, (halfWidth + PADDING) * scale, 0],
        },
        turn,
      ]}
    >
      <Part box={box} scale={scale} origin={[-PADDING, -halfWidth - PADDING]}>
        <Path d={paths.leaf} fill={theme.oliveIndicator} />
        <Path d={paths.lowerHalf} fill={theme.railCompleted} />
      </Part>
    </Animated.View>
  );
}

function Shadow({ pose, scale, theme }: MovingPartProps) {
  const restOpacity = theme.isDark ? 0.1 : 0.13;
  const follow = useAnimatedStyle(() => {
    const { x, y, stretch } = pose.value;
    const lift = Math.max(0, -y);
    return {
      opacity: restOpacity * (1 - lift / 60),
      transform: [
        { translateX: x * scale },
        { scaleX: (1 - lift / 90) * (1 + (1 - stretch) * 0.75) },
        { scaleY: SHADOW.flatness },
      ],
    };
  });
  return (
    <Animated.View
      testID="olive-shadow"
      style={[
        styles.part,
        {
          left: (BOX_WIDTH / 2 - SHADOW.radius) * scale,
          top: (SHADOW.y - SHADOW.radius) * scale,
          width: 2 * SHADOW.radius * scale,
          height: 2 * SHADOW.radius * scale,
          borderRadius: SHADOW.radius * scale,
          // On the dark disc a dark shadow would not show.
          backgroundColor: theme.isDark ? theme.onSolid : theme.onSaffron,
        },
        follow,
      ]}
    />
  );
}

function Face({ pose, scale, theme }: MovingPartProps) {
  const [eyesX, eyesY, eyesWidth, eyesHeight] = EYES_BOX;
  const ink = theme.onSaffron;
  const calm = useAnimatedStyle(() => ({ opacity: pose.value.joy < 0.5 ? 1 : 0 }));
  const laugh = useAnimatedStyle(() => ({ opacity: pose.value.joy < 0.5 ? 0 : 1 }));
  const eyes = useAnimatedStyle(() => ({
    transform: [{ translateX: pose.value.look * scale }, { scaleY: pose.value.eyes }],
  }));
  return (
    <>
      <Animated.View testID="olive-calm" style={[StyleSheet.absoluteFill, calm]}>
        <Animated.View
          style={[
            styles.part,
            {
              left: (eyesX - PADDING) * scale,
              top: (eyesY - PADDING) * scale,
              width: (eyesWidth + 2 * PADDING) * scale,
              height: (eyesHeight + 2 * PADDING) * scale,
            },
            eyes,
          ]}
        >
          <Part box={EYES_BOX} scale={scale} origin={[eyesX - PADDING, eyesY - PADDING]}>
            <Ellipse cx={50} cy={75} rx={4.6} ry={6} fill={ink} />
            <Ellipse cx={70} cy={75} rx={4.6} ry={6} fill={ink} />
            <Ellipse cx={51.8} cy={72.6} rx={1.8} ry={1.8} fill={theme.onSolid} />
            <Ellipse cx={71.8} cy={72.6} rx={1.8} ry={1.8} fill={theme.onSolid} />
          </Part>
        </Animated.View>
        <Part box={MOUTH_BOX} scale={scale}>
          <Path
            d="M54.5 84 C56.5 89 63.5 89 65.5 84"
            stroke={ink}
            strokeWidth={2.8}
            strokeLinecap="round"
            fill="none"
          />
        </Part>
      </Animated.View>
      <Animated.View testID="olive-laugh" style={[StyleSheet.absoluteFill, laugh]}>
        <Part box={LAUGH_BOX} scale={scale}>
          <Path
            d="M45 77 C46.5 70.5 53.5 70.5 55 77 M65 77 C66.5 70.5 73.5 70.5 75 77"
            stroke={ink}
            strokeWidth={3.1}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M52.5 83 C53.5 94.5 66.5 94.5 67.5 83 Z"
            fill={theme.primary}
            stroke={theme.primary}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          <Path
            d="M56 90.6 C58 88.4 62 88.4 64 90.6 C62.4 92 57.6 92 56 90.6 Z"
            fill={theme.saffron}
          />
        </Part>
      </Animated.View>
    </>
  );
}

interface OliveFigureProps {
  clock: SharedValue<number>;
  timeline: OliveTimeline;
  /** Width of the figure in px. */
  size: number;
  /** Behind a badge the olive has no feet and no shadow. */
  place: keyof typeof GROUND_FROM_CENTER;
  theme: SuryoyeTheme;
}

/**
 * The olive from the Zayto logo as a puppet: still drawings inside a few moving Views. It lies
 * over the center of its parent and takes no space. Decoration only, so the parent hides it from
 * screen readers.
 */
export function OliveFigure({ clock, timeline, size, place, theme }: OliveFigureProps) {
  const scale = size / BOX_WIDTH;
  const { tracks } = timeline;
  const pose = useDerivedValue(() => samplePose(tracks, clock.value));
  const parts = { pose, scale, theme };

  const jump = useAnimatedStyle(() => ({
    opacity: pose.value.y > HIDDEN_BELOW_Y ? 0 : 1,
    transform: [{ translateX: pose.value.x * scale }, { translateY: pose.value.y * scale }],
  }));
  const body = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${pose.value.lean}deg` },
      { scaleX: 1 + (1 - pose.value.stretch) * 0.75 },
      { scaleY: pose.value.stretch },
    ],
  }));

  return (
    <View
      collapsable={false}
      style={[
        styles.figure,
        {
          width: BOX_WIDTH * scale,
          height: BOX_HEIGHT * scale,
          marginLeft: (-BOX_WIDTH / 2) * scale,
          marginTop: GROUND_FROM_CENTER[place] - GROUND_Y * scale,
        },
      ]}
    >
      {place === "disc" ? <Shadow {...parts} /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, jump]}>
        {place === "disc" ? (
          <View testID="olive-feet" style={StyleSheet.absoluteFill}>
            <Part box={FEET_BOX} scale={scale}>
              <Ellipse cx={49} cy={114} rx={7.5} ry={5} fill={theme.oliveIndicator} />
              <Ellipse cx={71} cy={114} rx={7.5} ry={5} fill={theme.oliveIndicator} />
            </Part>
          </View>
        ) : null}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transformOrigin: [(BOX_WIDTH / 2) * scale, GROUND_Y * scale, 0] },
            body,
          ]}
        >
          <Leaf name="crestLeft" {...parts} />
          <Leaf name="crestRight" {...parts} />
          <Leaf name="armLeft" {...parts} />
          <Leaf name="armRight" {...parts} />
          <Part box={BODY_BOX} scale={scale}>
            <Path
              d="M60 41 C60 33 61 28 63 23"
              stroke={theme.oliveIndicator}
              strokeWidth={4.4}
              strokeLinecap="round"
              fill="none"
            />
            <Ellipse cx={60} cy={74} rx={30} ry={37} fill={theme.oliveFruit} />
            <Path
              d="M78.6 45 A30 37 0 0 1 45 106 A37.5 44.4 0 0 0 78.6 45 Z"
              fill={theme.oliveFruitShade}
              opacity={0.55}
            />
            <Ellipse cx={60} cy={40} rx={7} ry={2.5} fill={theme.oliveFruitShade} opacity={0.8} />
            <Path
              d="M43 52 C39 58 38 64 39 70"
              stroke={theme.onSolid}
              strokeWidth={4}
              strokeLinecap="round"
              fill="none"
              opacity={0.78}
            />
            <Ellipse cx={41.5} cy={85} rx={4.8} ry={3.1} fill={theme.terracotta} opacity={0.36} />
            <Ellipse cx={78.5} cy={85} rx={4.8} ry={3.1} fill={theme.terracotta} opacity={0.36} />
          </Part>
          <Face {...parts} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  figure: { position: "absolute", left: "50%", top: "50%" },
  part: { position: "absolute" },
});
