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
import { Square, Volume2 } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";

export type AudioIconButtonSize = "sm" | "md" | "lg";
export type AudioIconButtonVariant = "soft" | "surface" | "elevated";

export interface AudioIconButtonProps {
  onPress?: () => void;
  stopPropagation?: boolean;
  playing?: boolean;
  loading?: boolean;
  disabled?: boolean;
  playingIcon?: "stop" | "volume";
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
};

const DEFAULT_HIT_SLOP: Record<AudioIconButtonSize, number> = {
  sm: 8,
  md: 6,
  lg: 4,
};

/**
 * Shared circular audio playback button (or non-interactive indicator when
 * `onPress` is omitted inside a pressable parent card).
 * Uses WCAG tokens (`onPrimary` on `primary`, `primaryText` on soft/neutral surfaces),
 * guards against double taps while loading/disabled, and defaults `haptic` to false
 * because `suraytAudio.playPronunciation` already fires a selection haptic.
 */
export const AudioIconButton: React.FC<AudioIconButtonProps> = ({
  onPress,
  stopPropagation = false,
  playing = false,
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

  const bgColor = playing
    ? theme.primary
    : variant === "surface"
      ? theme.surface
      : variant === "elevated"
        ? theme.surfaceElevated
        : theme.primarySoft;

  const borderStyle =
    variant === "surface" || variant === "elevated"
      ? { borderWidth: 1, borderColor: playing ? theme.primary : theme.border }
      : undefined;

  const iconColor = playing ? theme.onPrimary : theme.primaryText;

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
    <ActivityIndicator size="small" color={playing ? theme.onPrimary : theme.primaryText} />
  ) : playing && playingIcon === "stop" ? (
    <Square size={dims.stop} color={iconColor} fill={iconColor} />
  ) : (
    <Volume2 size={dims.icon} color={iconColor} />
  );

  if (!onPress) {
    return (
      <View
        testID={testID}
        style={[containerStyle, disabled && styles.disabled]}
        accessibilityLabel={accessibilityLabel}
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

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      disabled={isInteractionDisabled}
      hitSlop={hitSlop ?? DEFAULT_HIT_SLOP[size]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (playing ? "Stop audio" : "Beluister uitspraak")}
      accessibilityState={{ disabled: Boolean(disabled), busy: Boolean(loading) }}
      style={({ pressed }) => [
        containerStyle,
        { opacity: disabled ? 0.5 : pressed && !isInteractionDisabled ? 0.78 : 1 },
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
  disabled: {
    opacity: 0.5,
  },
});
