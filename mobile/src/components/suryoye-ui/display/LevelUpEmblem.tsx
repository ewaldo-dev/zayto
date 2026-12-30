import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { buildSuryoyeTheme } from "@/theme/colors";
import { LevelBadge, type LevelBadgeTier } from "./LevelBadge";
import { OliveBurst } from "./OliveBurst";
import { OliveFigure, useOliveClock } from "./OliveFigure";
import { LEVEL_UP_TRACKS, OLIVE_TIMELINES, sampleTrack, WREATH_BURST } from "./oliveTimelineModel";

const BADGE_SIZE = 132;
const OLIVE_SIZE = 110;
const RAY_LENGTH = 126;
const RAYS_SIZE = 2 * RAY_LENGTH;

const RAYS = Array.from({ length: 12 }, (_, index) => {
  const corners = [-0.08, 0.08].map((spread) => {
    const angle = (index * Math.PI) / 6 + spread;
    return `${RAY_LENGTH * (1 + Math.cos(angle))},${RAY_LENGTH * (1 + Math.sin(angle))}`;
  });
  return `${RAY_LENGTH},${RAY_LENGTH} ${corners.join(" ")}`;
});

/** The clock of the level-up screen, with the styles that let the screen fade in on it. */
export function useLevelUpMotion() {
  const clock = useOliveClock(OLIVE_TIMELINES.peek.duration, "play");
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: sampleTrack(LEVEL_UP_TRACKS.backdropOpacity, clock.value),
  }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: sampleTrack(LEVEL_UP_TRACKS.textOpacity, clock.value),
    transform: [{ translateY: sampleTrack(LEVEL_UP_TRACKS.textY, clock.value) }],
  }));
  return { clock, backdropStyle, textStyle };
}

export interface LevelUpEmblemProps {
  tier: LevelBadgeTier;
  clock: SharedValue<number>;
}

/** New level badge with rays, a wreath, and the olive that peeks over it. For a dark backdrop. */
export const LevelUpEmblem: React.FC<LevelUpEmblemProps> = ({ tier, clock }) => {
  const theme = buildSuryoyeTheme("dark");
  const raysStyle = useAnimatedStyle(() => ({
    opacity: sampleTrack(LEVEL_UP_TRACKS.raysOpacity, clock.value),
    transform: [{ rotate: `${sampleTrack(LEVEL_UP_TRACKS.raysRotate, clock.value)}deg` }],
  }));
  const badgeStyle = useAnimatedStyle(() => ({
    opacity: sampleTrack(LEVEL_UP_TRACKS.badgeOpacity, clock.value),
    transform: [{ scale: sampleTrack(LEVEL_UP_TRACKS.badgeScale, clock.value) }],
  }));

  return (
    <View
      testID="level-up-emblem"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.stage}
    >
      <Animated.View style={[styles.rays, raysStyle]}>
        <Svg width={RAYS_SIZE} height={RAYS_SIZE} viewBox={`0 0 ${RAYS_SIZE} ${RAYS_SIZE}`}>
          {RAYS.map((points) => (
            <Polygon key={points} points={points} fill={tier.secondaryColor} opacity={0.18} />
          ))}
        </Svg>
      </Animated.View>
      <OliveBurst burst={WREATH_BURST} clock={clock} theme={theme} />
      <OliveFigure
        clock={clock}
        timeline={OLIVE_TIMELINES.peek}
        size={OLIVE_SIZE}
        place="badge"
        theme={theme}
      />
      <Animated.View style={badgeStyle}>
        <LevelBadge tier={tier} size={BADGE_SIZE} />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  stage: { width: 260, height: 240, alignItems: "center", justifyContent: "center" },
  rays: { position: "absolute" },
});
