import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { SuryoyeTheme, useSuryoyeTheme } from "@/theme/colors";

const SIZE = 48;

export type StartPointKind = "beginner" | "heritage" | "reader" | "returning";

interface DrawingProps {
  theme: SuryoyeTheme;
}

function Seedling({ theme }: DrawingProps) {
  return (
    <>
      <Ellipse cx={24} cy={39} rx={15} ry={5} fill={theme.terracotta} />
      <Path
        d="M24 38C24 30 23.5 25 24 19"
        fill="none"
        stroke={theme.oliveIndicator}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <Path d="M24 24C13 24 9 17 8 10C18 10 24 15 24 24Z" fill={theme.oliveIndicator} />
      <Path d="M24 24C18 20 13 15 8 10C18 10 24 15 24 24Z" fill={theme.railCompleted} />
      <Path d="M24 20C24 11 30 7 40 7C39 15 34 20 24 20Z" fill={theme.oliveIndicator} />
      <Path d="M24 20C30 16 35 12 40 7C39 15 34 20 24 20Z" fill={theme.railCompleted} />
    </>
  );
}

function SpeechBubbles({ theme }: DrawingProps) {
  return (
    <>
      <Path
        d="M10 6H28A6 6 0 0 1 34 12V20A6 6 0 0 1 28 26H17L9 32V26A6 6 0 0 1 4 20V12A6 6 0 0 1 10 6Z"
        fill={theme.terracotta}
      />
      <Path
        d="M11 13H27M11 19H21"
        stroke={theme.onTerracotta}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Path
        d="M22 20H38A6 6 0 0 1 44 26V32A6 6 0 0 1 39 38V44L31 38H22A6 6 0 0 1 16 32V26A6 6 0 0 1 22 20Z"
        fill={theme.gold}
        stroke={theme.goldBorder}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      {[24, 30, 36].map((x) => (
        <Circle key={x} cx={x} cy={29} r={2} fill={theme.onGold} />
      ))}
    </>
  );
}

/** Plain lines instead of letters: Serto needs its own font and spacing rules. */
function OpenBook({ theme }: DrawingProps) {
  const page = { fill: theme.onSolid, stroke: theme.goldBorder, strokeWidth: 1.4 };
  return (
    <>
      <Path d="M3 12L24 16L45 12V39L24 43L3 39Z" fill={theme.primary} />
      <Path d="M6 9C13 8 19 9 24 13V39C19 35 13 34 6 35Z" {...page} />
      <Path d="M42 9C35 8 29 9 24 13V39C29 35 35 34 42 35Z" {...page} />
      <Path
        d={
          "M10 16C14 15.5 17 16 20 18M10 22C14 21.5 17 22 20 24M10 28C14 27.5 17 28 20 30" +
          "M38 16C34 15.5 31 16 28 18M38 22C34 21.5 31 22 28 24"
        }
        fill="none"
        stroke={theme.primary}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </>
  );
}

function RestoredFile({ theme }: DrawingProps) {
  const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <>
      <Path
        d="M9 4H25L35 14V38A4 4 0 0 1 31 42H9A4 4 0 0 1 5 38V8A4 4 0 0 1 9 4Z"
        fill={theme.surfaceElevated}
        stroke={theme.goldBorder}
        strokeWidth={1.6}
      />
      <Path d="M25 4V14H35Z" fill={theme.gold} stroke={theme.goldBorder} strokeWidth={1.6} />
      <Path d="M11 19H25M11 25H20" {...line} stroke={theme.goldBorder} strokeWidth={2.2} />
      <Circle cx={33} cy={34} r={12} fill={theme.olive} />
      <Path
        d="M28 31A6.5 6.5 0 1 1 27 36M28 26.5V31.5H33"
        {...line}
        stroke={theme.onOlive}
        strokeWidth={2.4}
      />
    </>
  );
}

const DRAWINGS: Readonly<Record<StartPointKind, React.FC<DrawingProps>>> = {
  beginner: Seedling,
  heritage: SpeechBubbles,
  reader: OpenBook,
  returning: RestoredFile,
};

export interface StartPointIconProps {
  kind: StartPointKind;
  /** The drawing pops once when this turns true, not when it already is on mount. */
  selected: boolean;
}

/** Where a learner starts the course, for the `icon` slot of `SheetOptionRow`. */
export const StartPointIcon: React.FC<StartPointIconProps> = ({ kind, selected }) => {
  const theme = useSuryoyeTheme();
  const reducedMotion = useReducedMotion();
  const wasSelected = useRef(selected);
  const scale = useSharedValue(1);
  const Drawing = DRAWINGS[kind];

  useEffect(() => {
    if (selected !== wasSelected.current) {
      cancelAnimation(scale);
      if (selected && !reducedMotion) {
        scale.set(
          withSequence(withTiming(1.14, { duration: 70 }), withTiming(1, { duration: 90 }))
        );
      } else {
        scale.set(1);
      }
    }
    wasSelected.current = selected;
  }, [reducedMotion, scale, selected]);

  useEffect(() => () => cancelAnimation(scale), [scale]);

  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View
      testID={`start-point-icon-${kind}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.box}
    >
      <Animated.View style={pop}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Drawing theme={theme} />
        </Svg>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
});
