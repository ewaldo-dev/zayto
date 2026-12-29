import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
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
  hint?: string;
  tone?: GoalProgressTone;
  onPress?: () => void;
}

/**
 * Pure UI card displaying a single goal progress bar with optional Small-Area hint.
 * When `onPress` is set, the whole card acts as one accessible button with a chevron
 * signifier and clipped rounded corners to prevent Android press-tint bleed.
 */
export const GoalProgressCard: React.FC<GoalProgressCardProps> = ({
  title,
  meta,
  progressPct,
  hint,
  tone = "primary",
  onPress,
}) => {
  const theme = useSuryoyeTheme();
  const clamped = clampProgressPct(progressPct);

  const fillColor =
    tone === "olive"
      ? theme.olive
      : tone === "saffron"
        ? theme.saffronIndicator
        : theme.primary;

  const hintColor =
    tone === "olive"
      ? theme.oliveText
      : tone === "saffron"
        ? theme.saffronText
        : theme.primaryText;

  const composedA11yLabel = onPress
    ? `${title}: ${meta}, ${Math.round(clamped)}%${hint ? `. ${hint}` : ""}`
    : undefined;

  const content = (
    <View
      style={styles.inner}
      importantForAccessibility={onPress ? "no-hide-descendants" : "auto"}
      accessibilityElementsHidden={Boolean(onPress)}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
        <View style={styles.rightMeta}>
          <Text style={[styles.meta, { color: theme.textSecondary }]}>{meta}</Text>
          {onPress ? <ChevronRight size={14} color={theme.textMuted} /> : null}
        </View>
      </View>

      <SmoothProgressBar
        fullWidth
        progressPct={clamped}
        trackColor={theme.surface}
        fillColor={fillColor}
        height={6}
      />

      {hint ? <Text style={[styles.hint, { color: hintColor }]}>{hint}</Text> : null}
    </View>
  );

  return (
    <SurfaceCard
      tone="elevated"
      padding="sm"
      onPress={onPress}
      accessibilityLabel={composedA11yLabel}
      style={onPress ? styles.interactiveCard : styles.staticCard}
    >
      {content}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  staticCard: {
    width: "100%",
  },
  interactiveCard: {
    width: "100%",
    overflow: "hidden",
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
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  rightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
  },
  meta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 18,
    fontVariant: [...TABULAR_NUMS],
  },
  hint: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
  },
});
