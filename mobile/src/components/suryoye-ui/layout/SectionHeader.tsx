import React from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

export type SectionHeaderVariant = "title" | "kicker";

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
  variant?: SectionHeaderVariant;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared section heading primitive with `title` (13px bold) and `kicker` (11px uppercase)
 * variants. Wraps gracefully at 320dp and sets `accessibilityRole="header"` on the title.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  icon,
  right,
  variant = "title",
  style,
}) => {
  const theme = useSuryoyeTheme();
  const isKicker = variant === "kicker";

  return (
    <View style={[styles.container, style]}>
      <View style={styles.row}>
        <View style={styles.left}>
          {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
          <Text
            accessibilityRole="header"
            style={[
              isKicker ? styles.kickerText : styles.titleText,
              { color: isKicker ? theme.textMuted : theme.textPrimary },
            ]}
          >
            {title}
          </Text>
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 4,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 0,
    flexShrink: 1,
  },
  iconSlot: {
    flexShrink: 0,
  },
  titleText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  kickerText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    flexShrink: 1,
  },
  right: {
    flexShrink: 1,
    maxWidth: "100%",
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
});
