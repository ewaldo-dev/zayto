import React from "react";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import type { SuryoyeTheme } from "@/theme/colors";
import { sampleTrack, SEAL_TRACKS } from "./oliveTimelineModel";

/** A little askew, like a stamp set by hand. */
const TILT = "-8deg";
const CENTER = 40;
const TWIG_RADIUS = 25.5;
/** Angles along the twig in radians from the bottom. */
const TWIG_END = 2.55;
const LEAF_ANGLES = Array.from({ length: 9 }, (_, index) => 0.32 + index * 0.27);
/** Curves of one leaf that starts at 0,0 and points to the right. */
const SIDE_LEAF = [2.4, -3.6, 8, -3.4, 11, 0, 8, 3.4, 2.4, 3.6, 0, 0];
const TIP_LEAF = [2, -3, 6.6, -3, 9, 0, 6.6, 3, 2, 3, 0, 0];

type Side = -1 | 1;

function pointOnTwig(angle: number, side: Side) {
  return {
    x: CENTER + side * TWIG_RADIUS * Math.sin(angle),
    y: CENTER + TWIG_RADIUS * Math.cos(angle),
  };
}

function leafOnTwig(shape: number[], angle: number, side: Side, open: number): string {
  const { x, y } = pointOnTwig(angle, side);
  const turn = Math.atan2(-Math.sin(angle), side * Math.cos(angle)) + open;
  const points = [];
  for (let index = 0; index < shape.length; index += 2) {
    const [along, across] = [shape[index], shape[index + 1]];
    const pointX = x + along * Math.cos(turn) - across * Math.sin(turn);
    const pointY = y + along * Math.sin(turn) + across * Math.cos(turn);
    points.push(`${pointX.toFixed(2)} ${pointY.toFixed(2)}`);
  }
  return `M${x.toFixed(2)} ${y.toFixed(2)} C${points.join(" ")} Z`;
}

const SIDES: readonly Side[] = [-1, 1];

const TWIGS = SIDES.map((side) => {
  const end = pointOnTwig(TWIG_END, side);
  return (
    `M${CENTER} ${CENTER + TWIG_RADIUS} ` +
    `A${TWIG_RADIUS} ${TWIG_RADIUS} 0 0 ${side < 0 ? 1 : 0} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
  );
}).join(" ");

const LEAVES = SIDES.flatMap((side) => [
  ...LEAF_ANGLES.map((angle, index) =>
    leafOnTwig(SIDE_LEAF, angle, side, ((index % 2 ? 1 : -1) * side * Math.PI) / 5)
  ),
  leafOnTwig(TIP_LEAF, TWIG_END, side, 0),
]).join(" ");

interface OliveSealProps {
  clock: SharedValue<number>;
  theme: SuryoyeTheme;
}

/** Seal of a passed exam: two olive twigs around a check. It fills the round badge below it. */
export function OliveSeal({ clock, theme }: OliveSealProps) {
  const color = theme.oliveText;
  const press = useAnimatedStyle(() => ({
    opacity: sampleTrack(SEAL_TRACKS.opacity, clock.value),
    transform: [{ rotate: TILT }, { scale: sampleTrack(SEAL_TRACKS.scale, clock.value) }],
  }));
  const ring = useAnimatedStyle(() => ({
    opacity: sampleTrack(SEAL_TRACKS.ringOpacity, clock.value),
    transform: [{ scale: sampleTrack(SEAL_TRACKS.ringScale, clock.value) }],
  }));
  return (
    <>
      <Animated.View style={[styles.ring, { borderColor: color }, ring]} />
      <Animated.View testID="olive-seal" style={[StyleSheet.absoluteFill, press]}>
        <Svg width="100%" height="100%" viewBox="0 0 80 80">
          <Circle cx={CENTER} cy={CENTER} r={38} stroke={color} strokeWidth={2.8} fill="none" />
          <Path d={TWIGS} stroke={color} strokeWidth={1.7} strokeLinecap="round" fill="none" />
          <Path d={LEAVES} fill={color} />
          <Ellipse cx={40} cy={66} rx={4} ry={5} fill={theme.gold} />
          <Path
            d="M31.5 40.5 L37.8 46.8 L49 33.5"
            stroke={color}
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  ring: { position: "absolute", inset: "2.5%", borderWidth: 2, borderRadius: 999 },
});
