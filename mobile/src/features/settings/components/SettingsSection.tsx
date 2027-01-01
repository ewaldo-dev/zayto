import React, { Children, ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SectionHeader, SettingsRowGroup, SurfaceCard } from "@suryoye-ui";

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
}

/**
 * Titled card of settings rows with dividers in between, see `SettingsRowGroup`. No card when
 * every row is left out, as during a search.
 */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  if (Children.toArray(children).length === 0) return null;

  return (
    <View style={styles.section}>
      <SectionHeader variant="title" title={title} style={styles.sectionHeader} />
      <SurfaceCard tone="elevated" padding="none">
        <SettingsRowGroup>{children}</SettingsRowGroup>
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
