import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useSuryoyeTheme } from "@/theme/colors";

const SIZE = 48;
const STAGGER_MS = 70;

type StarCount = 1 | 2 | 3;
type Spot = readonly [left: number, top: number, size: number];

const SPOTS: Readonly<Record<StarCount, readonly Spot[]>> = {
  1: [[7, 6, 34]],
  2: [
    [0, 12, 24],
    [24, 12, 24],
  ],
  3: [
    [1, 23, 23],
    [12.5, 2, 23],
    [24, 23, 23],
  ],
};

function starPoint(corner: number): string {
  const radius = corner % 2 === 0 ? 10 : 4.7;
  const angle = (corner * 36 - 90) * (Math.PI / 180);
  return `${(radius * Math.cos(angle)).toFixed(2)} ${(radius * Math.sin(angle)).toFixed(2)}`;
}

const CORNERS = Array.from({ length: 10 }, (_, corner) => starPoint(corner));
const STAR = `M${CORNERS.join(" L")} Z`;
/** From the top clockwise to the notch at the bottom. */
const RIGHT_HALF = `M${CORNERS.slice(0, 6).join(" L")} Z`;

interface StarProps {
  spot: Spot;
  delayMs: number;
  selected: boolean;
}

function Star({ spot: [left, top, size], delayMs, selected }: StarProps) {
  const theme = useSuryoyeTheme();
  const reducedMotion = useReducedMotion();
  const wasSelected = useRef(selected);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (selected !== wasSelected.current) {
      cancelAnimation(scale);
      if (selected && !reducedMotion) {
        scale.set(
          withDelay(
            delayMs,
            withSequence(withTiming(1.24, { duration: 70 }), withTiming(1, { duration: 90 }))
          )
        );
      } else {
        scale.set(1);
      }
    }
    wasSelected.current = selected;
  }, [delayMs, reducedMotion, scale, selected]);

  useEffect(() => () => cancelAnimation(scale), [scale]);

  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View testID="star-cluster-star" style={[styles.star, { left, top }, pop]}>
      <Svg width={size} height={size} viewBox="-12 -12 24 24">
        <Path d={STAR} fill={theme.gold} />
        <Path d={RIGHT_HALF} fill={theme.goldBorder} opacity={0.32} />
        <Path
          d={STAR}
          fill="none"
          stroke={theme.goldBorder}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

export interface StarClusterProps {
  stars: StarCount;
  /** The stars pop one by one when this turns true, not when it already is on mount. */
  selected: boolean;
}

/** One to three gold stars, for the `icon` slot of `SheetOptionRow`. */
export const StarCluster: React.FC<StarClusterProps> = ({ stars, selected }) => (
  <View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    style={styles.box}
  >
    {SPOTS[stars].map((spot, index) => (
      <Star key={spot[0]} spot={spot} delayMs={index * STAGGER_MS} selected={selected} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
  star: { position: "absolute" },
});
