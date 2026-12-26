import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AlertTriangle,
  BookOpen,
  CloudUpload,
  FileText,
  Info,
  LifeBuoy,
  MessageSquarePlus,
  Mic,
  MicOff,
  Scale,
  ShieldCheck,
  Smartphone,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { OpenSettingsButton } from "../../components/suryoye-ui/OpenSettingsButton";
import { LEGAL_URLS, SOURCE_URLS } from "../../core/config/legalUrls";
import { getSpeakingModeSummaryNl } from "../../core/config/speakingModeOptions";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { GitHubIcon } from "./components/GitHubIcon";
import { SettingsActionRow, SettingsToggleRow } from "./components/SettingsRow";
import { SettingsSection } from "./components/SettingsSection";
import { SettingsTopBar } from "./components/SettingsTopBar";
import { SpeakingModeSheet } from "./components/SpeakingModeSheet";
import { useSettingsController } from "./hooks/useSettingsController";

/**
 * Grouped settings screen (/settings) hosting feedback controls, privacy
 * toggles, hosted legal documents, attribution links, and open-source notices.
 */
export default function SettingsScreen() {
  const theme = useSuryoyeTheme();
  const ctrl = useSettingsController();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <SettingsTopBar title="Instellingen" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <SettingsSection title="Leren en audio">
          <SettingsActionRow
            icon={
              ctrl.scriptSpeakingMode === "silent" ? (
                <MicOff size={19} color={theme.textSecondary} />
              ) : (
                <Mic size={19} color={theme.primaryText} />
              )
            }
            label="Meespreken"
            sublabel={getSpeakingModeSummaryNl(ctrl.scriptSpeakingMode)}
            onPress={ctrl.openSpeakingSheet}
          />
          <SettingsToggleRow
            icon={
              ctrl.scriptAutoPlayAudio ? (
                <Volume2 size={19} color={theme.primaryText} />
              ) : (
                <VolumeX size={19} color={theme.textSecondary} />
              )
            }
            label="Geluid automatisch afspelen"
            sublabel="Speelt uitspraak direct af bij nieuwe kaarten"
            value={ctrl.scriptAutoPlayAudio}
            onValueChange={ctrl.handleToggleAutoPlayAudio}
            accessibilityLabel="Geluid automatisch afspelen"
            showDivider
          />
        </SettingsSection>

        {ctrl.micRevokedNotice ? (
          <View
            style={[
              styles.micNoticeBanner,
              { backgroundColor: theme.goldSoft, borderColor: theme.goldBorder },
            ]}
          >
            <View style={styles.micNoticeHeader}>
              <MicOff size={15} color={theme.terracottaText} />
              <Text style={[styles.statusText, { color: theme.terracottaText }]}>
                {ctrl.micCanAskAgain
                  ? "Microfoontoegang is nog niet verleend voor spreekopdrachten."
                  : "Microfoontoegang staat uit in je toestelinstellingen."}
              </Text>
            </View>
            {!ctrl.micCanAskAgain ? (
              <OpenSettingsButton
                theme={theme}
                onPress={ctrl.openMicSettings}
                backgroundColor={theme.surfaceElevated}
              />
            ) : null}
          </View>
        ) : null}

        <SettingsSection title="Feedback en hulp">
          <SettingsActionRow
            icon={<MessageSquarePlus size={19} color={theme.primaryText} />}
            label="Feedback of fout melden"
            sublabel={
              ctrl.isWeb
                ? "Meld een fout, vertaling of idee"
                : "Meld een fout, vertaling of idee (of schud met je telefoon)"
            }
            onPress={ctrl.requestOpenFeedbackModal}
          />
          {!ctrl.isWeb ? (
            <SettingsToggleRow
              icon={<Smartphone size={19} color={theme.textSecondary} />}
              label="Schudden voor feedback"
              value={ctrl.shakeEnabled}
              onValueChange={ctrl.handleToggleShake}
              showDivider
            />
          ) : null}
          <SettingsActionRow
            icon={<LifeBuoy size={19} color={theme.textSecondary} />}
            label="Ondersteuning"
            onPress={() => ctrl.openUrl(LEGAL_URLS.support)}
            trailing="external"
            accessibilityRole="link"
            showDivider
          />
        </SettingsSection>

        {ctrl.pendingCount > 0 ? (
          <View style={[styles.statusBanner, { backgroundColor: theme.goldSoft }]}>
            <CloudUpload size={15} color={theme.terracottaText} />
            <Text style={[styles.statusText, { color: theme.terracottaText }]}>
              {ctrl.pendingCount === 1
                ? "1 melding wacht op internet"
                : `${ctrl.pendingCount} meldingen wachten op internet`}
            </Text>
          </View>
        ) : null}

        {ctrl.failedCount > 0 ? (
          <View style={[styles.failedBanner, { backgroundColor: theme.primarySoft }]}>
            <View style={styles.failedLabelWrap}>
              <AlertTriangle size={15} color={theme.errorText} />
              <Text style={[styles.statusText, { color: theme.errorText }]}>
                {ctrl.failedCount === 1
                  ? "1 melding kon niet worden verstuurd"
                  : `${ctrl.failedCount} meldingen konden niet worden verstuurd`}
              </Text>
            </View>
            <Pressable
              onPress={ctrl.handleRetryFailed}
              disabled={ctrl.retrying}
              accessibilityRole="button"
              style={[styles.retryChip, { borderColor: theme.error }]}
            >
              <Text style={[styles.retryChipText, { color: theme.errorText }]}>
                {ctrl.retrying ? "Bezig..." : "Opnieuw"}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <SettingsSection title="Privacy en gegevens">
          <SettingsToggleRow
            icon={<ShieldCheck size={19} color={theme.textSecondary} />}
            label="Anonieme crashrapporten"
            sublabel="Helpt fouten oplossen via Sentry EU (zonder persoonsgegevens)"
            helperText="Ben je jonger dan 16 jaar? Vraag eerst toestemming aan een ouder of verzorger."
            noticeText={
              ctrl.needsRestart
                ? "Volledige crashrapportage is actief na opnieuw opstarten van de app."
                : undefined
            }
            value={ctrl.crashReportingEnabled}
            onValueChange={ctrl.handleToggleCrashReporting}
            accessibilityLabel="Anonieme crashrapporten"
          />
          <SettingsActionRow
            icon={<FileText size={19} color={theme.textSecondary} />}
            label="Privacyverklaring"
            onPress={() => ctrl.openUrl(LEGAL_URLS.privacyPolicy)}
            trailing="external"
            accessibilityRole="link"
            showDivider
          />
          <SettingsActionRow
            icon={<Scale size={19} color={theme.textSecondary} />}
            label="Gebruikersvoorwaarden"
            onPress={() => ctrl.openUrl(LEGAL_URLS.termsOfUse)}
            trailing="external"
            accessibilityRole="link"
            showDivider
          />
        </SettingsSection>

        <SettingsSection title="Over Zayto">
          <SettingsActionRow
            icon={<Info size={19} color={theme.textSecondary} />}
            label="Over Zayto en bronnen"
            onPress={ctrl.openAbout}
          />
          <SettingsActionRow
            icon={<BookOpen size={19} color={theme.textSecondary} />}
            label="Open-source licenties"
            onPress={ctrl.openLicenses}
            showDivider
          />
          <SettingsActionRow
            icon={<GitHubIcon color={theme.textSecondary} />}
            label="Broncode op GitHub"
            sublabel="Zayto is open source"
            onPress={() => ctrl.openUrl(SOURCE_URLS.githubRepo)}
            trailing="external"
            accessibilityRole="link"
            showDivider
          />
        </SettingsSection>

        <Text style={[styles.versionFooter, { color: theme.textMuted }]}>
          {`Zayto versie ${ctrl.appVersion}`}
        </Text>
      </ScrollView>

      <SpeakingModeSheet
        visible={ctrl.speakingSheetOpen}
        speakingMode={ctrl.scriptSpeakingMode}
        isWeb={ctrl.isWeb}
        micDenied={ctrl.micDenied}
        canAskAgain={ctrl.micCanAskAgain}
        micRequesting={ctrl.micRequesting}
        onSelectSpeakingMode={(mode) => {
          void ctrl.handleSelectSpeakingMode(mode);
        }}
        onOpenSettings={ctrl.openMicSettings}
        onClose={ctrl.closeSpeakingSheet}
      />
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
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: -8,
  },
  micNoticeBanner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    marginTop: -8,
  },
  micNoticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  failedBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: -8,
  },
  failedLabelWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  statusText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
  retryChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  retryChipText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  versionFooter: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
});
