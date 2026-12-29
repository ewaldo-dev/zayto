import React, { ComponentRef, useEffect, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import {
  AlertTriangle,
  BookOpen,
  Cloud,
  CloudOff,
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
  Star,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { OpenSettingsButton, Pill } from "@suryoye-ui";
import {
  PREFERENCE_PAUSED_HINT_NL,
  PREFERENCE_PAUSED_STATUS_NL,
  SCRIPT_MODE_SCOPE_SUBLABEL_NL,
  SCRIPT_MODE_SETTING_TITLE_NL,
  SILENT_MODE_LABEL_NL,
  SILENT_MODE_SUBLABEL_NL,
  SPEAKING_SETTINGS_TITLE_NL,
} from "../../core/config/learningPreferencesCopy";
import { LEGAL_URLS, SOURCE_URLS } from "../../core/config/legalUrls";
import { getScriptDisplayModeSummaryNl } from "../../core/config/scriptDisplayModeOptions";
import { getSpeakingModeSummaryNl } from "../../core/config/speakingModeOptions";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { RADII } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";
import { BackupInfoSheet } from "./components/BackupInfoSheet";
import { GitHubIcon } from "./components/GitHubIcon";
import { ScriptModeSheet } from "./components/ScriptModeSheet";
import { SettingsActionRow, SettingsToggleRow } from "./components/SettingsRow";
import { SettingsSection } from "./components/SettingsSection";
import { SettingsTopBar } from "./components/SettingsTopBar";
import { SpeakingModeSheet } from "./components/SpeakingModeSheet";
import { useSettingsController } from "./hooks/useSettingsController";
import { formatBackupTimestampRelative } from "./model/backupTimestampFormatter";

const BACKUP_SCROLL_SETTLE_MS = 120;
const BACKUP_HIGHLIGHT_HOLD_MS = 900;
const BACKUP_REDUCED_MOTION_HOLD_MS = 1200;

/**
 * Grouped settings screen (/settings) hosting feedback controls, privacy
 * toggles, hosted legal documents, attribution links, and open-source notices.
 */
export default function SettingsScreen() {
  const theme = useSuryoyeTheme();
  const ctrl = useSettingsController();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const reducedMotion = useReducedMotion();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [privacySectionY, setPrivacySectionY] = useState<number | null>(null);
  const hasFocusedBackupRef = useRef(false);
  const highlightOpacity = useSharedValue(0);

  const highlightAnimatedStyle = useAnimatedStyle(() => ({
    opacity: highlightOpacity.value,
  }));

  useEffect(() => {
    if (
      focus !== "backup" ||
      ctrl.isWeb ||
      privacySectionY === null ||
      hasFocusedBackupRef.current
    ) {
      return;
    }

    hasFocusedBackupRef.current = true;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    const settleTimer = setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, privacySectionY - 16),
        animated: !reducedMotion,
      });

      if (reducedMotion) {
        highlightOpacity.value = 1;
        holdTimer = setTimeout(() => {
          highlightOpacity.value = 0;
        }, BACKUP_REDUCED_MOTION_HOLD_MS);
      } else {
        highlightOpacity.value = withSequence(
          withTiming(1, { duration: 260 }),
          withDelay(BACKUP_HIGHLIGHT_HOLD_MS, withTiming(0, { duration: 550 }))
        );
      }
    }, BACKUP_SCROLL_SETTLE_MS);

    return () => {
      clearTimeout(settleTimer);
      if (holdTimer !== null) {
        clearTimeout(holdTimer);
      }
      cancelAnimation(highlightOpacity);
    };
  }, [ctrl.isWeb, focus, highlightOpacity, privacySectionY, reducedMotion]);

  const scriptModeSublabel = `${getScriptDisplayModeSummaryNl(ctrl.scriptMode)}. ${SCRIPT_MODE_SCOPE_SUBLABEL_NL}.`;
  const isIos = Platform.OS === "ios";
  const osBackupName = isIos ? "iCloud-back-up" : "Google-back-up";
  const backupSublabel = ctrl.cloudBackupEnabled
    ? `Via je eigen ${osBackupName}`
    : "Uitgeschakeld, blijft alleen op dit toestel";
  const backupMetaText = ctrl.cloudBackupEnabled
    ? ctrl.cloudBackupLastSyncedAtMs !== null
      ? `Klaargezet ${formatBackupTimestampRelative(ctrl.cloudBackupLastSyncedAtMs)}`
      : "Wordt klaargezet na je eerste les"
    : undefined;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <SettingsTopBar title="Instellingen" />

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <SettingsSection title="Leervoorkeuren">
          <SettingsToggleRow
            icon={
              ctrl.reviewSilentMode ? (
                <VolumeX size={19} color={theme.primaryText} />
              ) : (
                <Volume2 size={19} color={theme.textSecondary} />
              )
            }
            label={SILENT_MODE_LABEL_NL}
            sublabel={SILENT_MODE_SUBLABEL_NL}
            value={ctrl.reviewSilentMode}
            onValueChange={ctrl.handleToggleSilentMode}
            accessibilityLabel={SILENT_MODE_LABEL_NL}
          />
          <SettingsActionRow
            icon={
              ctrl.reviewSilentMode ? (
                <MicOff size={19} color={theme.disabledText} />
              ) : ctrl.scriptSpeakingMode === "silent" ? (
                <MicOff size={19} color={theme.textSecondary} />
              ) : (
                <Mic size={19} color={theme.primaryText} />
              )
            }
            label={SPEAKING_SETTINGS_TITLE_NL}
            sublabel={getSpeakingModeSummaryNl(ctrl.scriptSpeakingMode)}
            statusText={ctrl.reviewSilentMode ? PREFERENCE_PAUSED_STATUS_NL : undefined}
            disabled={ctrl.reviewSilentMode}
            accessibilityHint={ctrl.reviewSilentMode ? PREFERENCE_PAUSED_HINT_NL : undefined}
            onPress={ctrl.openSpeakingSheet}
            showDivider
          />
          <SettingsToggleRow
            icon={
              ctrl.reviewSilentMode ? (
                <VolumeX size={19} color={theme.disabledText} />
              ) : ctrl.scriptAutoPlayAudio ? (
                <Volume2 size={19} color={theme.primaryText} />
              ) : (
                <VolumeX size={19} color={theme.textSecondary} />
              )
            }
            label="Geluid automatisch afspelen"
            sublabel="Leest nieuwe letters in het schrift automatisch voor"
            value={ctrl.scriptAutoPlayAudio}
            onValueChange={ctrl.handleToggleAutoPlayAudio}
            disabled={ctrl.reviewSilentMode}
            statusText={ctrl.reviewSilentMode ? PREFERENCE_PAUSED_STATUS_NL : undefined}
            accessibilityLabel="Geluid automatisch afspelen"
            accessibilityHint={ctrl.reviewSilentMode ? PREFERENCE_PAUSED_HINT_NL : undefined}
            showDivider
          />
          <SettingsActionRow
            icon={<BookOpen size={19} color={theme.textSecondary} />}
            label={SCRIPT_MODE_SETTING_TITLE_NL}
            sublabel={scriptModeSublabel}
            onPress={ctrl.openScriptModeSheet}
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
              <View style={{ marginTop: 12 }}>
                <OpenSettingsButton onPress={ctrl.openMicSettings} />
              </View>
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
            <Pill
              label={ctrl.retrying ? "Bezig..." : "Opnieuw"}
              size="sm"
              tone="error"
              bordered
              disabled={ctrl.retrying}
              onPress={ctrl.handleRetryFailed}
            />
          </View>
        ) : null}

        <SettingsSection title="Over Zayto">
          {ctrl.canReviewInStore ? (
            <SettingsActionRow
              icon={<Star size={15} color={theme.primaryText} fill={theme.primaryText} />}
              label={ctrl.storeReviewCopy.ctaTitle}
              sublabel={ctrl.storeReviewCopy.ctaSubtitle}
              onPress={ctrl.openStoreReview}
              trailing="external"
              accessibilityRole="link"
              emphasis="accent"
            />
          ) : null}
          <SettingsActionRow
            icon={<Info size={19} color={theme.textSecondary} />}
            label="Over Zayto en bronnen"
            onPress={ctrl.openAbout}
            showDivider={ctrl.canReviewInStore}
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

        <SettingsSection
          title="Privacy en gegevens"
          onLayout={(event) => {
            setPrivacySectionY(event.nativeEvent.layout.y);
          }}
        >
          {!ctrl.isWeb ? (
            <View>
              <Animated.View
                testID="settings-backup-highlight-overlay"
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  styles.backupHighlightOverlay,
                  { backgroundColor: theme.oliveSoft },
                  highlightAnimatedStyle,
                ]}
              />
              <SettingsToggleRow
                testID="settings-backup-row"
                icon={
                  ctrl.cloudBackupEnabled ? (
                    <Cloud size={19} color={theme.oliveText} />
                  ) : (
                    <CloudOff size={19} color={theme.textSecondary} />
                  )
                }
                label="Back-up van voortgang"
                sublabel={backupSublabel}
                metaText={backupMetaText}
                onInfoPress={ctrl.openBackupInfoSheet}
                infoAccessibilityLabel="Hoe werkt back-up van voortgang?"
                value={ctrl.cloudBackupEnabled}
                onValueChange={ctrl.handleToggleCloudBackup}
                accessibilityLabel="Back-up van voortgang"
              />
            </View>
          ) : null}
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
            showDivider={!ctrl.isWeb}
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
      <ScriptModeSheet
        visible={ctrl.scriptModeSheetOpen}
        scriptMode={ctrl.scriptMode}
        onSelectScriptMode={ctrl.handleSelectScriptMode}
        onClose={ctrl.closeScriptModeSheet}
      />
      <BackupInfoSheet
        visible={ctrl.backupInfoSheetOpen}
        isIos={isIos}
        onClose={ctrl.closeBackupInfoSheet}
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
    flexWrap: "wrap",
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
    minWidth: 0,
  },
  statusText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
  versionFooter: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
  },
  backupHighlightOverlay: {
    borderTopLeftRadius: RADII.surfaceCard,
    borderTopRightRadius: RADII.surfaceCard,
  },
});
