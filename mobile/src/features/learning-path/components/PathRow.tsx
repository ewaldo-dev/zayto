import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Lock } from "lucide-react-native";
import { getPhaseExamSize } from "../../../engine/examSize";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type PathRowTitleTone = "primary" | "secondary" | "muted" | "olive";
export type PathRowSubtitleTone = "muted" | "olive";
export type PathRowDensity = "default" | "compact";
export type PathRowTitleSize = "sm" | "md" | "lg";
export type PathRowTagTone = "olive" | "primary" | "terracotta";

export interface PathRowProps {
  title: string;
  subtitle?: string;
  titleTone?: PathRowTitleTone;
  subtitleTone?: PathRowSubtitleTone;
  density?: PathRowDensity;
  titleSize?: PathRowTitleSize;
  dimmed?: boolean;
  trailing?: React.ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
}

export interface PathRowTagProps {
  label: string;
  tone: PathRowTagTone;
  compact?: boolean;
}

/**
 * Shared pressable content row for Learning Path stops.
 * Haptic-free by design so callers remain the sole owner of selection/warning haptics.
 * Enforces 320dp anti-truncation wrapping and aligns trailing badges with the first title line.
 */
export const PathRow: React.FC<PathRowProps> = ({
  title,
  subtitle,
  titleTone = "primary",
  subtitleTone = "muted",
  density = "default",
  titleSize = "md",
  dimmed = false,
  trailing,
  onPress,
  accessibilityLabel,
}) => {
  const theme = useSuryoyeTheme();
  const isCompact = density === "compact";

  const titleColor =
    titleTone === "olive"
      ? theme.oliveText
      : titleTone === "secondary"
        ? theme.textSecondary
        : titleTone === "muted"
          ? theme.textMuted
          : theme.textPrimary;

  const subtitleColor = subtitleTone === "olive" ? theme.oliveText : theme.textMuted;

  const sizeStyle =
    titleSize === "lg" ? styles.titleLg : titleSize === "sm" ? styles.titleSm : styles.titleMd;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={isCompact ? { top: 4, bottom: 4 } : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        isCompact ? styles.compactRow : styles.defaultRow,
        { opacity: pressed ? (dimmed ? 0.45 : 0.65) : dimmed ? 0.65 : 1 },
      ]}
    >
      <View style={styles.textCol}>
        <Text
          style={[
            isCompact ? styles.titleRegular : styles.titleBold,
            sizeStyle,
            { color: titleColor },
          ]}
        >
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text
            style={[
              subtitleTone === "olive" ? styles.subtitleBold : styles.subtitleRegular,
              { color: subtitleColor, opacity: subtitleTone === "olive" ? 0.85 : 1 },
            ]}
          >
            {subtitle}
          </Text>
        )}
      </View>
      {trailing !== undefined && trailing !== null && (
        <View
          style={[styles.trailingWrap, isCompact ? styles.trailingCompact : styles.trailingDefault]}
        >
          {trailing}
        </View>
      )}
    </Pressable>
  );
};

/**
 * Right-aligned status/score label for Learning Path rows ("95%", "Start", "Toets", "Fouten").
 */
export const PathRowTag: React.FC<PathRowTagProps> = ({ label, tone, compact = false }) => {
  const theme = useSuryoyeTheme();
  const color =
    tone === "olive"
      ? theme.oliveText
      : tone === "terracotta"
        ? theme.terracottaText
        : theme.primaryText;

  return <Text style={[compact ? styles.tagCompact : styles.tag, { color }]}>{label}</Text>;
};

/**
 * Compact locked metadata badge used on locked phase exam rows in Part 1 and Part 2+.
 */
export const PathExamLockedMeta: React.FC = () => {
  const theme = useSuryoyeTheme();
  return (
    <View style={styles.lockedMeta}>
      <Lock size={11} color={theme.textMuted} />
      <Text style={[styles.lockedMetaText, { color: theme.textMuted }]}>
        {`${getPhaseExamSize().questionCount} vragen`}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  defaultRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    minHeight: 44,
    paddingVertical: 11,
    paddingRight: 6,
    gap: 8,
  },
  compactRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingRight: 6,
    gap: 8,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  titleBold: {
    fontFamily: SURAYT_FONTS.latinBold,
    flexShrink: 1,
    minWidth: 0,
  },
  titleRegular: {
    fontFamily: SURAYT_FONTS.latinRegular,
    flexShrink: 1,
    minWidth: 0,
  },
  titleLg: {
    fontSize: 15,
    lineHeight: 20,
  },
  titleMd: {
    fontSize: 14,
    lineHeight: 19,
  },
  titleSm: {
    fontSize: 13.5,
    lineHeight: 18,
  },
  subtitleRegular: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11.5,
    lineHeight: 15,
    marginTop: 2,
    flexShrink: 1,
  },
  subtitleBold: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
    flexShrink: 1,
  },
  trailingWrap: {
    flexShrink: 0,
    justifyContent: "center",
  },
  trailingDefault: {
    minHeight: 20,
  },
  trailingCompact: {
    minHeight: 19,
  },
  tag: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 20,
  },
  tagCompact: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 19,
    opacity: 0.85,
  },
  lockedMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 20,
  },
  lockedMetaText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 20,
  },
});
