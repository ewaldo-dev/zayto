import { useId, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useReduceTransparency } from "@/hooks/useReduceTransparency";
import { useSuryoyeTheme } from "@/theme/colors";

const RIM_WIDTH = 1.5;

/**
 * Lightweight 3-layer inner edge glow (max 16dp stroke -> at most 8dp visible inside the clip,
 * staying clear of card padding and text).
 */
const GLOW_LAYERS = [
  { strokeWidth: 16, strokeOpacity: 0.04 },
  { strokeWidth: 8, strokeOpacity: 0.05 },
  { strokeWidth: 3, strokeOpacity: 0.06 },
] as const;

export interface GlassRimProps {
  radius: number;
  glow?: boolean;
}

/** The lit edge of a glass pane over a solid card: bright top left, faint halfway, back at the end. */
export function GlassRim({ radius, glow = true }: GlassRimProps) {
  const theme = useSuryoyeTheme();
  const isReducedTransparency = useReduceTransparency();
  const gradientId = `rim${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const color = theme.onSolid;

  if (isReducedTransparency) return null;

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setSize((prev) =>
      prev.width === nextWidth && prev.height === nextHeight
        ? prev
        : { width: nextWidth, height: nextHeight }
    );
  };

  // Inset by half the stroke so the rim is never cut off.
  const inset = RIM_WIDTH / 2;
  const rimWidth = Math.max(0, width - RIM_WIDTH);
  const rimHeight = Math.max(0, height - RIM_WIDTH);
  const rimRadius = Math.max(0, radius - inset);

  return (
    <View
      testID="glass-rim"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={handleLayout}
      style={[styles.clip, { borderRadius: radius }]}
    >
      {width > 0 && height > 0 && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.75} />
              <Stop offset="0.5" stopColor={color} stopOpacity={0.12} />
              <Stop offset="1" stopColor={color} stopOpacity={0.5} />
            </LinearGradient>
          </Defs>
          {(glow ? GLOW_LAYERS : []).map(({ strokeWidth, strokeOpacity }) => (
            <Rect
              key={strokeWidth}
              x={0}
              y={0}
              width={width}
              height={height}
              rx={Math.max(0, radius)}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              strokeOpacity={strokeOpacity}
            />
          ))}
          <Rect
            x={inset}
            y={inset}
            width={rimWidth}
            height={rimHeight}
            rx={rimRadius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={RIM_WIDTH}
          />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
  },
});
