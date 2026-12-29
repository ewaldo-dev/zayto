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
  children?: React.ReactNode;
}

/**
 * Pure SVG circular progress ring for cyclical targets such as daily XP goals.
 * Starts at 12 o'clock via standard SVG `<G transform="rotate(-90 cx cy)">`,
 * omits the active arc at 0% to prevent a stray round-cap dot, and centers
 * optional vector children (such as a completion check icon).
 */
export const CircularProgressRing: React.FC<CircularProgressRingProps> = ({
  progressPct,
  size = 38,
  strokeWidth = 4,
  trackColor,
  fillColor,
  children,
}) => {
  const theme = useSuryoyeTheme();
  const clamped = clampProgressPct(progressPct);
  const center = size / 2;
  const radius = Math.max(1, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <View
      style={[styles.container, { width: size, height: size }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G transform={`rotate(-90 ${center} ${center})`}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={trackColor ?? theme.borderStrong}
            strokeWidth={strokeWidth}
          />
          {clamped > 0 && (
            <Circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={fillColor ?? theme.saffronIndicator}
              strokeWidth={strokeWidth}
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
