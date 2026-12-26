import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";

export type ResultHeroTone = "olive" | "primary" | "saffron" | "terracotta";
export type ResultHeroSize = "sm" | "md" | "lg";

export interface ResultHeroProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  kicker?: string;
  tone?: ResultHeroTone;
  size?: ResultHeroSize;
  bordered?: boolean;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const SIZE_METRICS: Record<
  ResultHeroSize,
  { badge: number; titleSize: number; titleLineHeight: number; badgeGap: number }
> = {
  sm: { badge: 60, titleSize: 18, titleLineHeight: 24, badgeGap: 12 },
  md: { badge: 72, titleSize: 22, titleLineHeight: 28, badgeGap: 14 },
  lg: { badge: 80, titleSize: 25, titleLineHeight: 31, badgeGap: 16 },
};

/**
 * Shared centered hero header for summary, report, confirmation, and gate views.
 * Uses semantic WCAG AA tokens and keeps the decorative badge hidden from screen readers.
 */
export const ResultHero: React.FC<ResultHeroProps> = ({
  icon,
  title,
  subtitle,
  kicker,
  tone = "olive",
  size = "md",
  bordered = false,
  children,
  style,
}) => {
  const theme = useSuryoyeTheme();
  const metrics = SIZE_METRICS[size];

  const badgeBg =
    tone === "primary"
      ? theme.primarySoft
      : tone === "saffron"
        ? theme.goldSoft
        : tone === "terracotta"
          ? theme.terracottaSoft
          : theme.oliveSoft;
  const borderColor =
    tone === "primary"
      ? theme.primary
      : tone === "saffron"
        ? theme.goldBorder
        : tone === "terracotta"
          ? theme.terracotta
          : theme.olive;
  const kickerColor =
    tone === "primary"
      ? theme.primaryText
      : tone === "saffron"
        ? theme.saffronText
        : tone === "terracotta"
          ? theme.terracottaText
          : theme.oliveText;

  return (
    <View style={[styles.container, style]}>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[
          styles.badge,
          {
            width: metrics.badge,
            height: metrics.badge,
            borderRadius: metrics.badge / 2,
            backgroundColor: badgeBg,
            marginBottom: metrics.badgeGap,
          },
          bordered && { borderWidth: 1.5, borderColor },
        ]}
      >
        {icon}
      </View>

      {Boolean(kicker) && <Text style={[styles.kicker, { color: kickerColor }]}>{kicker}</Text>}

      <Text
        accessibilityRole="header"
        style={[
          styles.title,
          {
            color: theme.textPrimary,
            fontSize: metrics.titleSize,
            lineHeight: metrics.titleLineHeight,
          },
        ]}
      >
        {title}
      </Text>

      {Boolean(subtitle) && (
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
      )}

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
  },
  badge: {
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    textAlign: "center",
    marginBottom: 4,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 6,
  },
});
