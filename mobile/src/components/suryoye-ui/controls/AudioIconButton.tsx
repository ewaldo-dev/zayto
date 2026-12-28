import React from "react";
import {
  ActivityIndicator,
  GestureResponderEvent,
  Insets,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { Pause, Play, Square, Volume2 } from "lucide-react-native";
import { triggerSelectionHaptic } from "@/core/utils/hapticsUtils";
import { useSuryoyeTheme } from "@/theme/colors";

export type AudioIconButtonSize = "sm" | "md" | "lg" | "xl" | "hero";
export type AudioIconButtonVariant = "soft" | "surface" | "elevated" | "solid";

export interface AudioIconButtonProps {
  onPress?: () => void;
  stopPropagation?: boolean;
  playing?: boolean;
  paused?: boolean;
  loading?: boolean;
  disabled?: boolean;
  playingIcon?: "stop" | "volume" | "pause";
  variant?: AudioIconButtonVariant;
  size?: AudioIconButtonSize;
  haptic?: boolean;
  hitSlop?: Insets | number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const DIMENSIONS: Record<AudioIconButtonSize, { box: number; icon: number; stop: number }> = {
  sm: { box: 28, icon: 14, stop: 11 },
  md: { box: 34, icon: 16, stop: 13 },
  lg: { box: 38, icon: 18, stop: 14 },
  xl: { box: 48, icon: 22, stop: 17 },
  hero: { box: 64, icon: 28, stop: 22 },
};

const DEFAULT_HIT_SLOP: Record<AudioIconButtonSize, number> = {
  sm: 8,
  md: 6,
  lg: 4,
  xl: 0,
  hero: 0,
};

/**
 * Shared circular audio playback button (or non-interactive indicator when
 * `onPress` is omitted inside a pressable parent card).
 * Uses WCAG tokens (`onPrimary` on `primary`, `onOlive` on `olive` when playing `solid`,
 * `disabledSurface`/`disabledText` when disabled), guards against double taps while
 * loading/disabled, and defaults `haptic` to false because `suraytAudio.playPronunciation`
 * already fires a selection haptic.
 */
export const AudioIconButton: React.FC<AudioIconButtonProps> = ({
  onPress,
  stopPropagation = false,
  playing = false,
  paused = false,
  loading = false,
  disabled = false,
  playingIcon = "stop",
  variant = "soft",
  size = "md",
  haptic = false,
  hitSlop,
  accessibilityLabel,
  style,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const dims = DIMENSIONS[size];
  const isInteractionDisabled = Boolean(disabled || loading);

  let bgColor: string;
  let iconColor: string;
  let borderStyle: ViewStyle | undefined;

  if (disabled) {
    // Explicit contract: disabled always wins visually and interactively (including playing && disabled),
    // while loading && disabled keeps showing the ActivityIndicator in disabledText color.
    bgColor = theme.disabledSurface;
    iconColor = theme.disabledText;
    borderStyle = { borderWidth: 1, borderColor: theme.border };
  } else if (playing) {
    if (variant === "solid") {
      bgColor = theme.olive;
      iconColor = theme.onOlive;
    } else {
      bgColor = theme.primary;
      iconColor = theme.onPrimary;
      if (variant === "surface" || variant === "elevated") {
        borderStyle = { borderWidth: 1, borderColor: theme.primary };
      }
    }
  } else if (paused && !loading) {
    if (variant === "solid") {
      bgColor = theme.primary;
      iconColor = theme.onPrimary;
    } else {
      bgColor = theme.primarySoft;
      iconColor = theme.primaryText;
      borderStyle = { borderWidth: 1, borderColor: theme.primary };
    }
  } else if (variant === "solid") {
    bgColor = theme.primary;
    iconColor = theme.onPrimary;
  } else if (variant === "surface") {
    bgColor = theme.surface;
    iconColor = theme.primaryText;
    borderStyle = { borderWidth: 1, borderColor: theme.border };
  } else if (variant === "elevated") {
    bgColor = theme.surfaceElevated;
    iconColor = theme.primaryText;
    borderStyle = { borderWidth: 1, borderColor: theme.border };
  } else {
    bgColor = theme.primarySoft;
    iconColor = theme.primaryText;
  }

  const containerStyle: StyleProp<ViewStyle> = [
    styles.circle,
    {
      width: dims.box,
      height: dims.box,
      borderRadius: dims.box / 2,
      backgroundColor: bgColor,
    },
    borderStyle,
    style,
  ];

  const iconNode = loading ? (
    <ActivityIndicator size="small" color={iconColor} />
  ) : !disabled && playing && playingIcon === "stop" ? (
    <Square size={dims.stop} color={iconColor} fill={iconColor} />
  ) : !disabled && playing && playingIcon === "pause" ? (
    <Pause size={dims.icon} color={iconColor} />
  ) : !disabled && paused && !playing ? (
    <Play size={dims.icon} color={iconColor} />
  ) : (
    <Volume2 size={dims.icon} color={iconColor} />
  );

  if (!onPress) {
    const hasLabel = Boolean(accessibilityLabel);
    return (
      <View
        testID={testID}
        style={containerStyle}
        accessible={hasLabel}
        accessibilityLabel={accessibilityLabel}
        accessibilityElementsHidden={!hasLabel}
        importantForAccessibility={hasLabel ? "auto" : "no-hide-descendants"}
      >
        {iconNode}
      </View>
    );
  }

  const handlePress = (event: GestureResponderEvent) => {
    if (stopPropagation) {
      event.stopPropagation();
    }
    if (isInteractionDisabled) return;
    if (haptic) triggerSelectionHaptic();
    onPress();
  };

  const defaultLabel = playing
    ? playingIcon === "pause"
      ? "Pauzeer audio"
      : "Stop audio"
    : paused
      ? "Hervat audio"
      : "Beluister uitspraak";

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      disabled={isInteractionDisabled}
      hitSlop={hitSlop ?? DEFAULT_HIT_SLOP[size]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? defaultLabel}
      accessibilityState={{ disabled: isInteractionDisabled, busy: Boolean(loading) }}
      style={({ pressed }) => [
        containerStyle,
        { opacity: pressed && !isInteractionDisabled ? 0.78 : 1 },
      ]}
    >
      {iconNode}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
