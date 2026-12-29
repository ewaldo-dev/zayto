import React from "react";
import { StyleSheet, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { SurfaceCard } from "./SurfaceCard";

export type NavRowCardAccent = "primary" | "olive";

export interface NavRowCardProps {
  /** Content of the flexible text column. */
  children: React.ReactNode;
  leading?: React.ReactNode;
  /** Replaces the default chevron. Keep it visual only: the whole card is the button. */
  trailing?: React.ReactNode;
  /** Colored border for a highlighted or completed destination. */
  accent?: NavRowCardAccent;
  /** Callers own haptics. */
  onPress: () => void;
  accessibilityLabel?: string;
}

/** Pressable card row that leads to another screen. */
export const NavRowCard: React.FC<NavRowCardProps> = ({
  children,
  leading,
  trailing,
  accent,
  onPress,
  accessibilityLabel,
}) => {
  const theme = useSuryoyeTheme();
  const accentColor =
    accent === "primary"
      ? theme.primaryIndicator
      : accent === "olive"
        ? theme.oliveIndicator
        : undefined;

  return (
    <SurfaceCard
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, accentColor ? { borderColor: accentColor } : null]}
    >
      {leading ? <View style={styles.fixedSlot}>{leading}</View> : null}
      <View style={styles.body}>{children}</View>
      <View style={styles.fixedSlot}>
        {trailing ?? <ChevronRight size={18} color={theme.textMuted} />}
      </View>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  fixedSlot: {
    flexShrink: 0,
  },
});
