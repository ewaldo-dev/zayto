import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { ExternalLink, MessageSquarePlus } from "lucide-react-native";
import { SOURCE_URLS } from "../../core/config/legalUrls";
import { openExternalUrl } from "../../core/utils/openExternalUrl";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { GitHubIcon } from "./components/GitHubIcon";
import { SettingsTopBar } from "./components/SettingsTopBar";

/**
 * About Zayto and sources screen (/settings/about) explaining the standardized
 * Šlomo Surayt course variant and displaying approved attribution links.
 */
export default function AboutScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const requestOpenFeedbackModal = useAppStore((s) => s.requestOpenFeedbackModal);
  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/settings" as any);
  };

  const openUrl = (url: string) => {
    void openExternalUrl(url, {
      toolbarColor: theme.surfaceElevated,
      controlsColor: theme.primaryText,
    });
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <SettingsTopBar title="Over Zayto en bronnen" onBack={goBack} />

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

        <View
          style={[
            styles.card,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Over de taalvariant</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            Zayto volgt de gestandaardiseerde Šlomo Surayt-leergang en de spelling en grammatica van
            het Surayt-Aramaic Online Project (AOP/SAOP). Surayt is een levende taal: lokale dorps-
            of streekvarianten kunnen in uitspraak en woordkeuze afwijken van de standaardvorm in
            deze app.
          </Text>
          <Pressable
            onPress={requestOpenFeedbackModal}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.feedbackLink,
              { borderTopColor: theme.border, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <MessageSquarePlus size={16} color={theme.primaryText} />
            <Text style={[styles.feedbackLinkText, { color: theme.primaryText }]}>
              Opmerking over een woord of uitspraak? Geef feedback
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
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
            <Text style={[styles.bold, { color: theme.textPrimary }]}>Prof. Dr. Shabo Talay</Text>,{" "}
            <Text style={[styles.bold, { color: theme.textPrimary }]}>
              Freie Universität Berlin
            </Text>
            ,{" "}
            <Text style={[styles.bold, { color: theme.textPrimary }]}>
              Bar Hebraeus Verlag / St. Ephrem Monastery
            </Text>{" "}
            en <Text style={[styles.bold, { color: theme.textPrimary }]}>projectpartners</Text>{" "}
            (medegefinancierd door het{" "}
            <Text style={[styles.bold, { color: theme.textPrimary }]}>Erasmus+</Text> programma van
            de Europese Unie). Dit materiaal wordt in Zayto gebruikt met schriftelijke toestemming
            van{" "}
            <Text style={[styles.bold, { color: theme.textPrimary }]}>Prof. Dr. Shabo Talay</Text>{" "}
            onder de licentie{" "}
            <Text style={[styles.bold, { color: theme.textPrimary }]}>CC BY 4.0</Text> (of, waar CC
            BY 4.0 niet volledig geldt, een gratis, niet-exclusieve licentie voor niet-commercieel
            educatief gebruik).
          </Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            <Text style={[styles.bold, { color: theme.textPrimary }]}>Wijzigingen:</Text> de teksten
            zijn voor Zayto bewerkt en opnieuw ingedeeld in interactieve lessen en oefeningen,
            aangevuld met Nederlandse vertalingen en leerondersteuning, en de audio is lokaal in de
            app gebundeld voor offline gebruik. Zayto volgt de{" "}
            <Text style={[styles.bold, { color: theme.textPrimary }]}>
              AOP/SAOP-spelling en -grammatica
            </Text>
            . Zayto is niet aangesloten bij en wordt niet onderschreven door de licentiegevers.
          </Text>

          <View style={[styles.linksWrap, { borderTopColor: theme.border }]}>
            <Pressable
              onPress={() => openUrl(SOURCE_URLS.slomoSuraytTextbook)}
              accessibilityRole="link"
              style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.72 : 1 }]}
            >
              <View style={styles.linkTextCol}>
                <Text style={[styles.linkText, { color: theme.primaryText }]}>
                  textbook.surayt.com
                </Text>
                <Text style={[styles.linkSub, { color: theme.textMuted }]}>
                  Šlomo Surayt lesmateriaal
                </Text>
              </View>
              <ExternalLink size={16} color={theme.primaryText} />
            </Pressable>
            <Pressable
              onPress={() => openUrl(SOURCE_URLS.saopCorpus)}
              accessibilityRole="link"
              style={({ pressed }) => [
                styles.linkRow,
                styles.linkDivider,
                { borderTopColor: theme.border, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <View style={styles.linkTextCol}>
                <Text style={[styles.linkText, { color: theme.primaryText }]}>
                  corpus.surayt.com
                </Text>
                <Text style={[styles.linkSub, { color: theme.textMuted }]}>SAOP corpusportaal</Text>
              </View>
              <ExternalLink size={16} color={theme.primaryText} />
            </Pressable>
            <Pressable
              onPress={() => openUrl(SOURCE_URLS.aramaicOnlineProject)}
              accessibilityRole="link"
              style={({ pressed }) => [
                styles.linkRow,
                styles.linkDivider,
                { borderTopColor: theme.border, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <View style={styles.linkTextCol}>
                <Text style={[styles.linkText, { color: theme.primaryText }]}>
                  Aramaic-Online Project
                </Text>
                <Text style={[styles.linkSub, { color: theme.textMuted }]}>
                  Freie Universität Berlin
                </Text>
              </View>
              <ExternalLink size={16} color={theme.primaryText} />
            </Pressable>
            <Pressable
              onPress={() => openUrl(SOURCE_URLS.morEphremMonastery)}
              accessibilityRole="link"
              style={({ pressed }) => [
                styles.linkRow,
                styles.linkDivider,
                { borderTopColor: theme.border, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <View style={styles.linkTextCol}>
                <Text style={[styles.linkText, { color: theme.primaryText }]}>morephrem.com</Text>
                <Text style={[styles.linkSub, { color: theme.textMuted }]}>
                  St. Ephrem Monastery en Bar Hebraeus Verlag
                </Text>
              </View>
              <ExternalLink size={16} color={theme.primaryText} />
            </Pressable>
            <Pressable
              onPress={() => openUrl(SOURCE_URLS.ccBy40Nl)}
              accessibilityRole="link"
              style={({ pressed }) => [
                styles.linkRow,
                styles.linkDivider,
                { borderTopColor: theme.border, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <View style={styles.linkTextCol}>
                <Text style={[styles.linkText, { color: theme.primaryText }]}>
                  CC BY 4.0 licentie
                </Text>
                <Text style={[styles.linkSub, { color: theme.textMuted }]}>
                  Creative Commons Attribution 4.0
                </Text>
              </View>
              <ExternalLink size={16} color={theme.primaryText} />
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>Open source</Text>
          <Text style={[styles.body, { color: theme.textSecondary }]}>
            De broncode van de Zayto-app is open source (GPL-3.0) en openbaar in te zien op GitHub.
            Dit geldt alleen voor de app-software; het Šlomo Surayt-lesmateriaal en de audio-opnames
            hierboven vallen onder de hierboven genoemde licentie en toestemming van de makers.
          </Text>
          <View style={[styles.linksWrap, { borderTopColor: theme.border }]}>
            <Pressable
              onPress={() => openUrl(SOURCE_URLS.githubRepo)}
              accessibilityRole="link"
              style={({ pressed }) => [
                styles.linkRow,
                styles.iconLinkRow,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <GitHubIcon color={theme.textSecondary} />
              <View style={styles.linkTextCol}>
                <Text style={[styles.linkText, { color: theme.primaryText }]}>
                  github.com/ewaldo-dev/zayto
                </Text>
                <Text style={[styles.linkSub, { color: theme.textMuted }]}>
                  Broncode van Zayto op GitHub
                </Text>
              </View>
              <ExternalLink size={16} color={theme.primaryText} />
            </Pressable>
          </View>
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
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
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
  feedbackLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingTop: 12,
    marginTop: 2,
    borderTopWidth: 1,
  },
  feedbackLinkText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  linksWrap: {
    borderTopWidth: 1,
    marginTop: 4,
  },
  linkRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  iconLinkRow: {
    gap: 12,
  },
  linkDivider: {
    borderTopWidth: 1,
  },
  linkTextCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
    gap: 1,
  },
  linkText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  linkSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
  },
});
