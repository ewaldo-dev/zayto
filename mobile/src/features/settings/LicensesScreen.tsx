import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SectionHeader } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { LicenseAccordionCard } from "./components/LicenseAccordionCard";
import { SettingsTopBar } from "./components/SettingsTopBar";
import { FONT_LICENSES, RUNTIME_LICENSE_GROUPS } from "./model/licensesData";

/**
 * Open-source licenses screen (/settings/licenses) showing Google Noto Fonts
 * (SIL OFL 1.1) and grouped runtime dependency notices.
 */
export default function LicensesScreen() {
  const theme = useSuryoyeTheme();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <SettingsTopBar title="Open-source licenties" fallbackHref="/settings" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.intro, { color: theme.textSecondary }]}>
          Zayto maakt gebruik van de onderstaande open-source lettertypen en softwarebibliotheken.
          Tik op een sectie om de volledige licentietekst te lezen.
        </Text>

        <View style={styles.section}>
          <SectionHeader variant="title" title="Lettertypen" style={styles.sectionHeader} />
          {FONT_LICENSES.map((font) => (
            <LicenseAccordionCard
              key={font.id}
              title={font.title}
              licenseLabel={font.licenseLabel}
              copyrightLines={font.copyrightLines}
              licenseParagraphs={font.licenseParagraphs}
            />
          ))}
        </View>

        <View style={styles.section}>
          <SectionHeader variant="title" title="Runtime-packages" style={styles.sectionHeader} />
          {RUNTIME_LICENSE_GROUPS.map((group) => (
            <LicenseAccordionCard
              key={group.id}
              title={group.title}
              licenseLabel={group.licenseLabel}
              summary={group.summary}
              packages={group.packages}
              licenseParagraphs={group.licenseParagraphs}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 18,
  },
  intro: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 20,
    paddingHorizontal: 4,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    paddingHorizontal: 4,
  },
});
