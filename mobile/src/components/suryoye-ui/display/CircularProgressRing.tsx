import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { useSuryoyeTheme } from "@/theme/colors";
import { clampProgressPct } from "./SmoothProgressBar";

export interface CircularProgressRingProps {
  progressPct: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  fillColor?: string;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}

/**
 * Pure SVG circular progress ring for cyclical targets such as daily XP goals and
 * active learning-path stages. Starts at 12 o'clock via `<G transform="rotate(-90 cx cy)">`,
 * omits the active arc at 0% to prevent a stray round-cap dot, and guards invalid geometry.
 */
export const CircularProgressRing: React.FC<CircularProgressRingProps> = ({
  progressPct,
  size = 38,
  strokeWidth = 4,
  trackColor,
  fillColor,
  accessibilityLabel,
  children,
}) => {
  const theme = useSuryoyeTheme();
  const clamped = clampProgressPct(progressPct);
  const safeSize = Number.isFinite(size) && size > 0 ? size : 38;
  const safeStroke = Number.isFinite(strokeWidth)
    ? Math.max(1, Math.min(safeSize / 2, strokeWidth))
    : 4;
  const center = safeSize / 2;
  const radius = Math.max(1, (safeSize - safeStroke) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <View
      style={[styles.container, { width: safeSize, height: safeSize }]}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Svg width={safeSize} height={safeSize} viewBox={`0 0 ${safeSize} ${safeSize}`}>
        <G transform={`rotate(-90 ${center} ${center})`}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={trackColor ?? theme.borderStrong}
            strokeWidth={safeStroke}
          />
          {clamped > 0 && (
            <Circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={fillColor ?? theme.saffronIndicator}
              strokeWidth={safeStroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          )}
        </G>
      </Svg>
      {children ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.centerOverlay]}>
          {children}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  centerOverlay: {
    alignItems: "center",
    justifyContent: "center",
  },
});
