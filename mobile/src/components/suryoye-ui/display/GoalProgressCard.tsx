import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { TABULAR_NUMS } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";
import { SurfaceCard } from "../layout/SurfaceCard";
import { clampProgressPct, SmoothProgressBar } from "./SmoothProgressBar";

export type GoalProgressTone = "primary" | "olive" | "saffron";

export interface GoalProgressCardProps {
  title: string;
  meta: string;
  progressPct: number;
  /** Progress before the session, so the bar fills up from there. */
  fromPct?: number;
  hint?: string;
  tone?: GoalProgressTone;
}

/**
 * Pure UI card displaying a single goal progress bar with optional Small-Area hint.
 * Uses WCAG 1.4.11 graphical indicator tokens (`>= 3.0:1`) in both light and dark mode.
 */
export const GoalProgressCard: React.FC<GoalProgressCardProps> = ({
  title,
  meta,
  progressPct,
  fromPct,
  hint,
  tone = "primary",
}) => {
  const theme = useSuryoyeTheme();
  const clamped = clampProgressPct(progressPct);

  const fillColor =
    tone === "olive"
      ? theme.oliveIndicator
      : tone === "saffron"
        ? theme.saffronIndicator
        : theme.primaryIndicator;

  const hintColor =
    tone === "olive" ? theme.oliveText : tone === "saffron" ? theme.saffronText : theme.primaryText;

  return (
    <SurfaceCard tone="elevated" padding="sm" style={styles.card}>
      <View style={styles.inner}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
          <Text style={[styles.meta, { color: theme.textSecondary }]}>{meta}</Text>
        </View>

        <SmoothProgressBar
          fullWidth
          accessibilityLabel={title}
          progressPct={clamped}
          fromPct={fromPct}
          trackColor={tone === "saffron" ? theme.surface : theme.borderStrong}
          fillColor={fillColor}
          height={6}
        />

        {hint ? <Text style={[styles.hint, { color: hintColor }]}>{hint}</Text> : null}
      </View>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
  },
  inner: {
    width: "100%",
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 4,
  },
  // No `lineHeight`: Android enlarges it less than the font, which cuts off the g and j.
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  meta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 18,
    flexShrink: 0,
    fontVariant: [...TABULAR_NUMS],
  },
  hint: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
  },
});
