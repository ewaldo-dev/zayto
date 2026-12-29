import React from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { MessageSquarePlus } from "lucide-react-native";
import { SettingsActionRow, SurfaceCard } from "@suryoye-ui";
import { SOURCE_URLS } from "../../core/config/legalUrls";
import { openThemedExternalUrl } from "../../core/utils/openExternalUrl";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SPACING } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";
import { GitHubIcon } from "./components/GitHubIcon";
import { SettingsTopBar } from "./components/SettingsTopBar";

interface AboutLinkItem {
  kind: "link";
  url: string;
  label: string;
  sublabel: string;
}

interface AboutTextItem {
  kind: "text";
  label: string;
  sublabel: string;
}

type AboutSourceItem = AboutLinkItem | AboutTextItem;

const ABOUT_SOURCE_ITEMS: readonly AboutSourceItem[] = [
  {
    kind: "text",
    label: "textbook.surayt.com",
    sublabel: "Šlomo Surayt lesmateriaal",
  },
  {
    kind: "text",
    label: "corpus.surayt.com",
    sublabel: "SAOP corpusportaal",
  },
  {
    kind: "link",
    url: SOURCE_URLS.aramaicOnlineProject,
    label: "Aramaic-Online Project",
    sublabel: "Freie Universität Berlin",
  },
  {
    kind: "text",
    label: "morephrem.com",
    sublabel: "St. Ephrem Monastery en Bar Hebraeus Verlag",
  },
  {
    kind: "link",
    url: SOURCE_URLS.ccBy40Nl,
    label: "CC BY 4.0 licentie",
    sublabel: "Creative Commons Attribution 4.0",
  },
];

interface AboutTextSourceRowProps {
  label: string;
  sublabel: string;
  showDivider?: boolean;
}

function AboutTextSourceRow({ label, sublabel, showDivider = false }: AboutTextSourceRowProps) {
  const theme = useSuryoyeTheme();

  return (
    <View>
      {showDivider ? (
        <View style={[styles.sourceDivider, { backgroundColor: theme.border }]} />
      ) : null}
      <View style={styles.sourceRow}>
        <Text selectable style={[styles.sourceLabel, { color: theme.textSecondary }]}>
          {label}
        </Text>
        <Text style={[styles.sourceSublabel, { color: theme.textMuted }]}>{sublabel}</Text>
      </View>
    </View>
  );
}

/**
 * About Zayto and sources screen (/settings/about) explaining the standardized
 * Šlomo Surayt course variant and displaying approved attribution links.
 */
export default function AboutScreen() {
  const theme = useSuryoyeTheme();
  const requestOpenFeedbackModal = useAppStore((s) => s.requestOpenFeedbackModal);
  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const openUrl = (url: string) => {
    void openThemedExternalUrl(url, theme);
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <SettingsTopBar title="Over Zayto en bronnen" fallbackHref="/settings" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.brandAnchor}>
          <Image
            source={require("../../../assets/images/icon.png")}
            style={[styles.brandIcon, { borderColor: theme.border }]}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
          <Text style={[styles.brandTitle, { color: theme.textPrimary }]}>Zayto</Text>
          <Text style={[styles.brandVersion, { color: theme.textMuted }]}>
            {`Versie ${appVersion}`}
          </Text>
        </View>

        <SurfaceCard tone="elevated" padding="none">
          <View style={styles.cardText}>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Over de taalvariant
            </Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              Zayto volgt de gestandaardiseerde Šlomo Surayt-leergang en de spelling en grammatica
              van het Surayt-Aramaic Online Project (AOP/SAOP). Surayt is een levende taal: lokale
              dorps- of streekvarianten kunnen in uitspraak en woordkeuze afwijken van de
              standaardvorm in deze app.
            </Text>
          </View>
          <View style={[styles.rows, { borderTopColor: theme.border }]}>
            <SettingsActionRow
              icon={<MessageSquarePlus size={18} color={theme.primaryText} />}
              label="Opmerking over een woord of uitspraak? Geef feedback"
              trailing="none"
              onPress={requestOpenFeedbackModal}
            />
          </View>
        </SurfaceCard>

        <SurfaceCard tone="elevated" padding="none">
          <View style={styles.cardText}>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Bronvermelding</Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              Een belangrijk deel van de woordenlijsten, dialogen, leesteksten, vertalingen en
              audio-opnames is afkomstig van{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>Šlomo Surayt</Text>{" "}
              (textbook.surayt.com), ontwikkeld binnen het{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>
                Aramaic-Online Project (AOP)
              </Text>{" "}
              en het{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>
                Surayt-Aramaic Online Project (SAOP)
              </Text>{" "}
              onder leiding van{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>Prof. Dr. Shabo Talay</Text>
              ,{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>
                Freie Universität Berlin
              </Text>
              ,{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>
                Bar Hebraeus Verlag / St. Ephrem Monastery
              </Text>{" "}
              en <Text style={[styles.bold, { color: theme.textPrimary }]}>projectpartners</Text>{" "}
              (medegefinancierd door het{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>Erasmus+</Text> programma
              van de Europese Unie). Dit materiaal wordt in Zayto gebruikt met schriftelijke
              toestemming van{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>Prof. Dr. Shabo Talay</Text>{" "}
              onder de licentie{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>CC BY 4.0</Text> (of, waar
              CC BY 4.0 niet volledig geldt, een gratis, niet-exclusieve licentie voor
              niet-commercieel educatief gebruik).
            </Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              <Text style={[styles.bold, { color: theme.textPrimary }]}>Wijzigingen:</Text> de
              teksten zijn voor Zayto bewerkt en opnieuw ingedeeld in interactieve lessen en
              oefeningen, aangevuld met Nederlandse vertalingen en leerondersteuning, en de audio is
              lokaal in de app gebundeld voor offline gebruik. Zayto volgt de{" "}
              <Text style={[styles.bold, { color: theme.textPrimary }]}>
                AOP/SAOP-spelling en -grammatica
              </Text>
              . Zayto is niet aangesloten bij en wordt niet onderschreven door de licentiegevers.
            </Text>
          </View>
          <View style={[styles.rows, { borderTopColor: theme.border }]}>
            {ABOUT_SOURCE_ITEMS.map((item, index) =>
              item.kind === "link" ? (
                <SettingsActionRow
                  key={item.label}
                  label={item.label}
                  sublabel={item.sublabel}
                  trailing="external"
                  accessibilityRole="link"
                  showDivider={index > 0}
                  onPress={() => openUrl(item.url)}
                />
              ) : (
                <AboutTextSourceRow
                  key={item.label}
                  label={item.label}
                  sublabel={item.sublabel}
                  showDivider={index > 0}
                />
              )
            )}
          </View>
        </SurfaceCard>

        <SurfaceCard tone="elevated" padding="none">
          <View style={styles.cardText}>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Open source</Text>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              De broncode van de Zayto-app is open source (GPL-3.0 met App Store- en Google
              Play-uitzondering) en openbaar in te zien op GitHub. Dit geldt alleen voor de
              app-software; de naam en het logo van Zayto, het Šlomo Surayt-lesmateriaal en de
              audio-opnames vallen buiten de open-source code-licentie.
            </Text>
          </View>
          <View style={[styles.rows, { borderTopColor: theme.border }]}>
            <SettingsActionRow
              icon={<GitHubIcon color={theme.textSecondary} />}
              label="github.com/ewaldo-dev/zayto"
              sublabel="Broncode van Zayto op GitHub"
              trailing="external"
              accessibilityRole="link"
              onPress={() => openUrl(SOURCE_URLS.githubRepo)}
            />
          </View>
        </SurfaceCard>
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
    paddingTop: 20,
    paddingBottom: 32,
    gap: 16,
  },
  brandAnchor: {
    alignItems: "center",
    paddingVertical: 6,
    gap: 6,
  },
  brandIcon: {
    width: 60,
    height: 60,
    borderRadius: 15,
    borderWidth: 1,
  },
  brandTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    marginTop: 2,
  },
  brandVersion: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
  cardText: {
    padding: SPACING.cardPadding,
    gap: 10,
  },
  cardTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
  },
  body: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  bold: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  rows: {
    borderTopWidth: 1,
  },
  sourceDivider: {
    height: 1,
    marginLeft: 16,
  },
  sourceRow: {
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 2,
  },
  sourceLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 20,
  },
  sourceSublabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
});
