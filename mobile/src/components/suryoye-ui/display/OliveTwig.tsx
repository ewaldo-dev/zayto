import React, { memo, useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Ellipse, G, Path } from "react-native-svg";
import { useSuryoyeTheme } from "@/theme/colors";
import { leafPaths } from "./OliveFigure";

const SIZE = 48;

type OliveCount = 1 | 2 | 3;
type Leaf = readonly [x: number, y: number, angle: number, length: number, halfWidth: number];
type Olive = readonly [x: number, y: number];

interface Twig {
  branch: string;
  stalks: readonly string[];
  leaves: readonly Leaf[];
  olives: readonly Olive[];
  /** Compared with the body of `OliveFigure`. */
  oliveScale: number;
}

/** One branch that grows: every step has one olive more. Drawn in a box of 48 x 48. */
const TWIGS: Readonly<Record<OliveCount, Twig>> = {
  1: {
    branch: "M9 20.6 C14 14.6 21 11.1 29 10.1",
    stalks: ["M21.4 13 C21.2 16.6 21 19.6 21 22.6"],
    leaves: [
      [14.4, 15.8, -124, 13, 2.9],
      [28.4, 10.2, 14, 14, 2.9],
      [22.5, 11.8, -62, 8.5, 2.4],
    ],
    olives: [[21, 33]],
    oliveScale: 0.27,
  },
  2: {
    branch: "M3.5 21 C11.5 13.5 23.5 9.5 35.5 10.5",
    stalks: ["M14.1 14.6 C13.7 18 13.5 21 13.5 24", "M30.5 10.9 C31.1 14 31.5 17 31.5 20"],
    leaves: [
      [9.5, 16.4, -124, 13, 2.9],
      [34.9, 10.5, 14, 12, 2.8],
      [22.5, 11.6, -70, 9, 2.5],
    ],
    olives: [
      [13.5, 33.6],
      [31.5, 29.4],
    ],
    oliveScale: 0.25,
  },
  3: {
    branch: "M3 20.5 C11 12 26 7.5 39 10",
    stalks: [
      "M11.4 13.9 C10.6 17 10 20 9.6 22.5",
      "M24 9.8 C24.2 16 24.2 22 24 27",
      "M35.4 9.7 C37 12.5 38 15.5 38.4 18.5",
    ],
    leaves: [
      [8, 16.2, -126, 12, 2.8],
      [38.2, 9.9, 18, 9.6, 2.5],
      [17.4, 11.4, -86, 8.6, 2.4],
      [27.6, 9, -42, 10, 2.6],
    ],
    olives: [
      [9.6, 30.6],
      [38.4, 26.8],
      [24, 35.8],
    ],
    oliveScale: 0.235,
  },
};

const TwigDrawing = memo(function TwigDrawing({ olives }: { olives: OliveCount }) {
  const theme = useSuryoyeTheme();
  const twig = TWIGS[olives];
  return (
    <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <Path
        d={twig.branch}
        stroke={theme.oliveIndicator}
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={twig.stalks.join(" ")}
        stroke={theme.oliveIndicator}
        strokeWidth={1.8}
        strokeLinecap="round"
        fill="none"
      />
      {twig.leaves.map(([x, y, angle, length, halfWidth]) => {
        const { leaf, lowerHalf } = leafPaths(length, halfWidth);
        return (
          <G key={angle} transform={`translate(${x} ${y}) rotate(${angle})`}>
            <Path d={leaf} fill={theme.oliveIndicator} />
            <Path d={lowerHalf} fill={theme.railCompleted} />
          </G>
        );
      })}
      {twig.olives.map(([x, y]) => (
        <G
          key={x}
          testID="olive-twig-fruit"
          transform={`translate(${x} ${y}) scale(${twig.oliveScale})`}
        >
          <Ellipse rx={30} ry={37} fill={theme.oliveFruit} />
          <Path
            d="M18.6 -29 A30 37 0 0 1 -15 32 A37.5 44.4 0 0 0 18.6 -29 Z"
            fill={theme.oliveFruitShade}
          />
          <Path
            d="M-15 -18.5 C-20 -11 -20.5 -4.5 -19.5 1"
            stroke={theme.onSolid}
            strokeWidth={7.8}
            strokeLinecap="round"
            fill="none"
            opacity={0.78}
          />
        </G>
      ))}
    </Svg>
  );
});

export interface OliveTwigProps {
  olives: OliveCount;
  /** The twig sways once when this turns true, not when it already is on mount. */
  selected: boolean;
}

/** Olive twig that shows a small amount by count, for the `icon` slot of `SheetOptionRow`. */
export const OliveTwig: React.FC<OliveTwigProps> = ({ olives, selected }) => {
  const reducedMotion = useReducedMotion();
  const wasSelected = useRef(selected);
  const angle = useSharedValue(0);

  useEffect(() => {
    if (selected && !wasSelected.current && !reducedMotion) {
      angle.set(
        withSequence(
          withTiming(-7, { duration: 80 }),
          withTiming(4, { duration: 110 }),
          withTiming(0, { duration: 90 })
        )
      );
    }
    wasSelected.current = selected;
  }, [angle, reducedMotion, selected]);

  // Apart from the effect above, so a twig that is no longer chosen still ends upright.
  useEffect(() => () => cancelAnimation(angle), [angle]);

  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View testID="olive-twig" style={[styles.twig, sway]}>
        <TwigDrawing olives={olives} />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  /** Turns around the end where the branch is attached. */
  twig: { width: SIZE, height: SIZE, transformOrigin: [4, 20, 0] },
});
