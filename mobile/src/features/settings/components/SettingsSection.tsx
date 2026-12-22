import React, { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
}

/**
 * Grouped elevated card section used on /settings and /settings/about.
 */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>{title}</Text>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.border,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
});
