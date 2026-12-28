import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { RADII, SPACING } from "@/theme/tokens";

export type SurfaceCardTone = "elevated" | "surface";
export type SurfaceCardPadding = "sm" | "md" | "lg";

export interface SurfaceCardProps {
  children: React.ReactNode;
  tone?: SurfaceCardTone;
  padding?: SurfaceCardPadding;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const PADDING_MAP: Record<SurfaceCardPadding, number> = {
  sm: 12,
  md: SPACING.cardPadding,
  lg: 20,
};

/**
 * Pure static card container matching Zayto's parchment surface tokens.
 */
export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  children,
  tone = "elevated",
  padding = "md",
  style,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const backgroundColor = tone === "surface" ? theme.surface : theme.surfaceElevated;

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor,
          borderColor: theme.border,
          padding: PADDING_MAP[padding],
        },
        style,
      ]}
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
});
