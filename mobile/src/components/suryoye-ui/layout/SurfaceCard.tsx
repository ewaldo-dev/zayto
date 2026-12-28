import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";

export type SurfaceCardTone = "elevated" | "surface";
export type SurfaceCardPadding = "sm" | "md" | "lg";

export interface SurfaceCardProps {
  children: React.ReactNode;
  tone?: SurfaceCardTone;
  padding?: SurfaceCardPadding;
  style?: StyleProp<ViewStyle>;
}

const PADDING_MAP: Record<SurfaceCardPadding, number> = {
  sm: 12,
  md: 16,
  lg: 20,
};

/**
 * Pure static card container matching Zayto's parchment surface tokens.
 * Interactive press handling is intentionally deferred until Batch 3.2.
 */
export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  children,
  tone = "elevated",
  padding = "md",
  style,
}) => {
  const theme = useSuryoyeTheme();
  const backgroundColor = tone === "surface" ? theme.surface : theme.surfaceElevated;

  return (
    <View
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
    borderRadius: 16,
    borderWidth: 1,
  },
});
