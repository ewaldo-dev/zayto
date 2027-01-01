import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { centeredContentStyle } from "@/theme/layout";
import { LETTER_SPACING, SPACING } from "@/theme/tokens";
import { SURAYT_FONTS } from "@/theme/typography";

export interface TabScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Extra row below the title, such as section tabs. */
  children?: React.ReactNode;
}

/**
 * Shared title block for the bottom-tab screens. The horizontal gutter belongs to the
 * caller, so the header can sit inside a padded scroll container or a bordered bar.
 * The title row keeps a fixed minimum height so titles align across tabs.
 */
export const TabScreenHeader: React.FC<TabScreenHeaderProps> = ({
  title,
  subtitle,
  right,
  children,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={[styles.container, children ? styles.containerWithExtra : null]}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.textPrimary }]}>
          {title}
        </Text>
        {right}
      </View>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
      ) : null}
      {children ? <View style={styles.extra}>{children}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...centeredContentStyle,
    paddingTop: 10,
    paddingBottom: SPACING.cardGap,
  },
  containerWithExtra: {
    paddingBottom: 8,
  },
  titleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    alignContent: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 44,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 24,
    letterSpacing: LETTER_SPACING.screenTitle,
    flexShrink: 1,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  extra: {
    marginTop: 2,
  },
});
