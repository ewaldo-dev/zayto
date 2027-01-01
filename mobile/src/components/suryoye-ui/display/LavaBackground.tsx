import { useEffect, useId, useState } from "react";
import { AppState, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { useSuryoyeTheme } from "@/theme/colors";

/** Opacity in the middle of a blob; it fades to nothing at the edge. */
const PEAK_OPACITY = 0.9;

const TINTS = {
  bordeaux: { deep: "heroLavaDeep", warm: "heroLavaWarm" },
  terracotta: { deep: "heroLavaClayDeep", warm: "heroLavaClayWarm" },
} as const;

export type LavaTone = keyof typeof TINTS;

export interface LavaBackgroundProps {
  radius: number;
  tone?: LavaTone;
  /** Pass whether the screen is in view; off by default, so the lava stands still. */
  animated?: boolean;
}

interface BlobSpec {
  tint: "deep" | "warm";
  place: ViewStyle;
  driftX: number;
  driftY: number;
  /** One way, from one end of the path to the other. */
  durationMs: number;
}

const BLOBS: readonly BlobSpec[] = [
  {
    tint: "warm",
    place: { top: 0, marginTop: "-25%", left: "-20%", width: "80%" },
    driftX: 60,
    driftY: 45,
    durationMs: 12000,
  },
  {
    tint: "deep",
    place: { bottom: 0, marginBottom: "-30%", right: "-20%", width: "90%" },
    driftX: -55,
    driftY: -50,
    durationMs: 15000,
  },
];

/** False in the background and while inactive, which includes a locked screen. */
function useIsAppActive(): boolean {
  const [isActive, setIsActive] = useState(
    () => AppState.currentState !== "background" && AppState.currentState !== "inactive"
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setIsActive(state === "active");
    });
    return () => subscription.remove();
  }, []);

  return isActive;
}

/** One still gradient circle; only the layer around it slides, on the UI thread. */
function LavaBlob({
  spec,
  tone,
  isRunning,
}: {
  spec: BlobSpec;
  tone: LavaTone;
  isRunning: boolean;
}) {
  const theme = useSuryoyeTheme();
  const gradientId = `lava${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const color = theme[TINTS[tone][spec.tint]];
  const progress = useSharedValue(0);
  const { driftX, driftY, durationMs } = spec;

  useEffect(() => {
    if (!isRunning) return;
    const easing = Easing.inOut(Easing.ease);
    // Finish the leg from wherever it paused, then go back and forth: resuming never jumps.
    const rest = Math.round(durationMs * (1 - progress.get()));
    const leg = (to: number) => withTiming(to, { duration: durationMs, easing });
    progress.set(
      withSequence(
        withTiming(1, { duration: rest, easing }),
        withRepeat(withSequence(leg(0), leg(1)), -1)
      )
    );
    return () => cancelAnimation(progress);
  }, [durationMs, isRunning, progress]);

  const motionStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.get() * driftX }, { translateY: progress.get() * driftY }],
  }));

  return (
    // A GPU texture while it moves, so the gradient is not drawn again; freed when it stands still.
    <Animated.View
      renderToHardwareTextureAndroid={isRunning}
      shouldRasterizeIOS={isRunning}
      style={[styles.blob, spec.place, motionStyle]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={PEAK_OPACITY} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${gradientId})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * Slow lava lamp behind a bordeaux or terracotta card; `radius` is the card's corner. Decoration
 * only: it stands still with reduced motion, out of view, and while the app is not active.
 */
export function LavaBackground({
  radius,
  tone = "bordeaux",
  animated = false,
}: LavaBackgroundProps) {
  const isAppActive = useIsAppActive();
  const reducedMotion = useReducedMotion();
  const isRunning = animated && isAppActive && !reducedMotion;

  return (
    <View
      testID="lava"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.clip, { borderRadius: radius }]}
    >
      {BLOBS.map((spec, index) => (
        <LavaBlob key={index} spec={spec} tone={tone} isRunning={isRunning} />
      ))}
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
  blob: {
    position: "absolute",
    aspectRatio: 1,
  },
});
