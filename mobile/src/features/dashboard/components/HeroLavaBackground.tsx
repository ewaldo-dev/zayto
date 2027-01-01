import { useEffect, useId, useState } from "react";
import { AppState, StyleSheet, View, type ViewStyle } from "react-native";
import { useIsFocused } from "expo-router";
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
import { useSuryoyeTheme } from "../../../theme/colors";
import { HERO_CARD_RADIUS } from "./heroCardStyles";

/** Opacity in the middle of a blob; it fades to nothing at the edge. */
const PEAK_OPACITY = 0.9;
const REST_SCALE = 0.85;
const SCALE_RANGE = 0.35;
const SETTLE_MS = 600;

interface BlobSpec {
  tone: "heroLavaDeep" | "heroLavaWarm";
  /** Small enough that its soft edge stays on the card, so the drift can be seen. */
  place: ViewStyle;
  driftX: number;
  driftY: number;
  durationMs: number;
}

const BLOBS: readonly BlobSpec[] = [
  {
    tone: "heroLavaWarm",
    place: { top: 0, marginTop: "-25%", left: "-20%", width: "80%" },
    driftX: 70,
    driftY: 55,
    durationMs: 5000,
  },
  {
    tone: "heroLavaDeep",
    place: { bottom: 0, marginBottom: "-30%", right: "-20%", width: "90%" },
    driftX: -65,
    driftY: -60,
    durationMs: 6000,
  },
  {
    tone: "heroLavaWarm",
    place: { bottom: 0, marginBottom: "-25%", left: "5%", width: "65%" },
    driftX: 60,
    driftY: -70,
    durationMs: 7000,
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

/** One still gradient circle; only the layer around it moves, on the UI thread. */
function LavaBlob({ spec, isRunning }: { spec: BlobSpec; isRunning: boolean }) {
  const theme = useSuryoyeTheme();
  const gradientId = `lava${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const progress = useSharedValue(0);
  const { driftX, driftY, durationMs } = spec;
  const color = theme[spec.tone];

  useEffect(() => {
    if (!isRunning) return;
    // Ease back to the start first, so resuming never jumps.
    progress.set(
      withSequence(
        withTiming(0, { duration: SETTLE_MS }),
        withRepeat(
          withTiming(1, { duration: durationMs, easing: Easing.inOut(Easing.ease) }),
          -1,
          true
        )
      )
    );
    return () => cancelAnimation(progress);
  }, [durationMs, isRunning, progress]);

  const motionStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.get() * driftX },
      { translateY: progress.get() * driftY },
      { scale: REST_SCALE + progress.get() * SCALE_RANGE },
    ],
  }));

  return (
    <Animated.View style={[styles.blob, spec.place, motionStyle]}>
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
 * Calm lava lamp behind a bordeaux hero card. Decoration only: it stands still with reduced
 * motion, when Start is not in view, and while the app is not active.
 */
export function HeroLavaBackground() {
  const isFocused = useIsFocused();
  const isAppActive = useIsAppActive();
  const reducedMotion = useReducedMotion();
  const isRunning = isFocused && isAppActive && !reducedMotion;

  return (
    <View
      testID="hero-lava"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.clip}
    >
      {BLOBS.map((spec, index) => (
        <LavaBlob key={index} spec={spec} isRunning={isRunning} />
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
    borderRadius: HERO_CARD_RADIUS,
  },
  blob: {
    position: "absolute",
    aspectRatio: 1,
  },
});
