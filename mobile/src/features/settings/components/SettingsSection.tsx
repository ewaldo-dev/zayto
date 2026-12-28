import React, { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SectionHeader, SurfaceCard } from "@suryoye-ui";

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
}

/**
 * Grouped elevated card section used on /settings and /settings/about.
 */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <View style={styles.section}>
      <SectionHeader variant="title" title={title} style={styles.sectionHeader} />
      <SurfaceCard tone="elevated" padding="none">
        {children}
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  sectionHeader: {
    paddingHorizontal: 4,
  },
});
