import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII, SPACING } from "@/theme/tokens";
import { PressableScale } from "../controls/PressableScale";

export type SurfaceCardTone = "elevated" | "surface";
export type SurfaceCardPadding = "none" | "sm" | "md" | "lg";

export interface SurfaceCardProps {
  children: React.ReactNode;
  tone?: SurfaceCardTone;
  padding?: SurfaceCardPadding;
  /** Renders PressableScale when defined; callers own haptics. */
  onPress?: () => void;
  /** Only applies when onPress is set. */
  disabled?: boolean;
  /**
   * Applied to PressableScale when interactive. On static cards, only pass this when
   * the card has NO interactive children (sets `accessible={true}`).
   */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const PADDING_MAP: Record<SurfaceCardPadding, number> = {
  none: 0,
  sm: 12,
  md: SPACING.cardPadding,
  lg: 20,
};

/**
 * Pure card container matching Zayto's parchment surface tokens.
 * Applies `overflow: "hidden"` automatically only when `padding === "none"` so
 * iOS shadows (`CARD_SHADOW`) on padded cards are never clipped.
 */
export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  children,
  tone = "elevated",
  padding = "md",
  onPress,
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const baseBg = tone === "surface" ? theme.surface : theme.surfaceElevated;
  const isDisabledPressable = Boolean(onPress && disabled);

  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    padding === "none" && styles.clipped,
    {
      backgroundColor: isDisabledPressable ? theme.disabledSurface : baseBg,
      borderColor: theme.border,
      padding: PADDING_MAP[padding],
    },
    style,
  ];

  if (onPress) {
    return (
      <PressableScale
        testID={testID}
        onPress={onPress}
        disabled={disabled}
        activeScale={0.985}
        borderRadius={RADII.surfaceCard}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: Boolean(disabled) }}
        style={cardStyle}
      >
        {children}
      </PressableScale>
    );
  }

  return (
    <View
      testID={testID}
      accessible={accessibilityLabel ? true : undefined}
      accessibilityLabel={accessibilityLabel}
      style={cardStyle}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.surfaceCard,
    borderWidth: 1,
  },
  clipped: {
    overflow: "hidden",
  },
});
