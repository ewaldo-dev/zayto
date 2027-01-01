import { useEffect, useId, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSuryoyeTheme } from "../../theme/colors";

const RIM_WIDTH = 1.5;
/**
 * SVG has no blur, so faint strokes stacked in 1dp steps make the soft inner glow; coarser steps
 * show as rings. Half of each stroke is clipped away, which leaves at most 12dp: less than the card
 * padding, so never under text.
 */
const GLOW_WIDTHS = Array.from({ length: 12 }, (_, i) => 24 - i * 2);
const GLOW_OPACITY = 0.015;

/** iOS only: Android and web have no such setting, and a failed read counts as off. */
export function useReduceTransparency(): boolean {
  const [isReduced, setIsReduced] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let isMounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled?.()
      ?.then((value) => {
        if (isMounted) setIsReduced(value === true);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener?.(
      "reduceTransparencyChanged",
      (value) => setIsReduced(value === true)
    );
    return () => {
      isMounted = false;
      subscription?.remove?.();
    };
  }, []);

  return isReduced;
}

/** The lit edge of a glass pane over the lava: bright top left, faint halfway, back at the end. */
export function GlassRim({ radius, glow = true }: { radius: number; glow?: boolean }) {
  const theme = useSuryoyeTheme();
  const isReducedTransparency = useReduceTransparency();
  const gradientId = `rim${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const color = theme.onSolid;

  if (isReducedTransparency) return null;

  const handleLayout = (event: LayoutChangeEvent) => {
    const { layout } = event.nativeEvent;
    setSize({ width: layout.width, height: layout.height });
  };

  // Inset by half the stroke so the rim is never cut off.
  const inset = RIM_WIDTH / 2;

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
          {(glow ? GLOW_WIDTHS : []).map((strokeWidth) => (
            <Rect
              key={strokeWidth}
              x={0}
              y={0}
              width={width}
              height={height}
              rx={radius}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              strokeOpacity={GLOW_OPACITY}
            />
          ))}
          <Rect
            x={inset}
            y={inset}
            width={width - RIM_WIDTH}
            height={height - RIM_WIDTH}
            rx={radius - inset}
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
