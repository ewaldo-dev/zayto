import { useId } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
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
}

interface BlobSpec {
  tint: "deep" | "warm";
  place: ViewStyle;
}

const BLOBS: readonly BlobSpec[] = [
  {
    tint: "warm",
    place: { top: 0, marginTop: "-25%", left: "-20%", width: "80%" },
  },
  {
    tint: "deep",
    place: { bottom: 0, marginBottom: "-30%", right: "-20%", width: "90%" },
  },
  {
    tint: "warm",
    place: { bottom: 0, marginBottom: "-25%", left: "5%", width: "65%" },
  },
];

function LavaBlob({ spec, tone }: { spec: BlobSpec; tone: LavaTone }) {
  const theme = useSuryoyeTheme();
  const gradientId = `lava${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const color = theme[TINTS[tone][spec.tint]];

  return (
    <View style={[styles.blob, spec.place]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={PEAK_OPACITY} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill={`url(#${gradientId})`} />
      </Svg>
    </View>
  );
}

/**
 * Static soft radial-gradient blobs behind a bordeaux or terracotta card; `radius` is the card's
 * corner. Pure UI decoration with zero continuous animation overhead.
 */
export function LavaBackground({ radius, tone = "bordeaux" }: LavaBackgroundProps) {
  return (
    <View
      testID="lava"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.clip, { borderRadius: radius }]}
    >
      {BLOBS.map((spec, index) => (
        <LavaBlob key={index} spec={spec} tone={tone} />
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
