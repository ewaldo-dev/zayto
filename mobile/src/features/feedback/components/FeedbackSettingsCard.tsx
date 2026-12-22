import React, { useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import {
  AlertTriangle,
  CloudUpload,
  MessageSquarePlus,
  ShieldCheck,
  Smartphone,
} from "lucide-react-native";
import { LEGAL_URLS } from "../../../core/config/legalUrls";
import { feedbackRepository } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { feedbackSyncService } from "../engine/feedbackSyncService";
import { needsRestartForCrashReporting, syncSentryActivation } from "../engine/sentrySetup";

/**
 * Compact feedback card for StatsScreen allowing users to open the feedback
 * modal manually, toggle shake-to-report, and view offline queue status.
 */
export function FeedbackSettingsCard() {
  const theme = useSuryoyeTheme();
  const isWeb = Platform.OS === "web";
  const legalAccepted = useAppStore((s) => s.legalAccepted);
  const shakeEnabled = useAppStore((s) => s.feedbackShakeEnabled);
  const crashReportingEnabled = useAppStore((s) => s.crashReportingEnabled);
  const pendingCount = useAppStore((s) => s.pendingFeedbackCount);
  const failedCount = useAppStore((s) => s.failedFeedbackCount);
  const setShakeEnabled = useAppStore((s) => s.setFeedbackShakeEnabled);
  const setCrashReportingEnabled = useAppStore((s) => s.setCrashReportingEnabled);
  const requestOpenFeedbackModal = useAppStore((s) => s.requestOpenFeedbackModal);
  const [retrying, setRetrying] = useState(false);
  const [needsRestart, setNeedsRestart] = useState(() => needsRestartForCrashReporting());

  const handleToggleShake = (nextValue: boolean) => {
    setShakeEnabled(nextValue);
    try {
      feedbackRepository.setShakeEnabled(nextValue);
    } catch (err) {
      console.warn("Failed to persist shake feedback preference:", err);
    }
  };

  const handleToggleCrashReporting = (nextValue: boolean) => {
    try {
      feedbackRepository.setCrashReportingEnabled(nextValue);
      setCrashReportingEnabled(nextValue);
    } catch (err) {
      console.warn("Failed to persist crash reporting preference:", err);
      // Always honor in-memory opt-out immediately even if SQLite persistence fails.
      if (!nextValue) {
        setCrashReportingEnabled(false);
        syncSentryActivation(legalAccepted, false);
        setNeedsRestart(false);
      }
      return;
    }
    const activated = syncSentryActivation(legalAccepted, nextValue);
    setNeedsRestart(nextValue && legalAccepted && !activated && needsRestartForCrashReporting());
  };

  const openExternalUrl = (url: string) => {
    void Linking.openURL(url).catch((err) => {
      console.warn("Failed to open legal or support URL:", err);
    });
  };

  const handleRetryFailed = () => {
    if (retrying) return;
    setRetrying(true);
    void feedbackSyncService.retryFailed().finally(() => setRetrying(false));
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>Feedback</Text>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>
          {isWeb
            ? "Meld een fout, vertaling of idee via de knop hieronder"
            : "Maak een screenshot of schud met je telefoon om een fout of vertaling te melden"}
        </Text>
      </View>

      <Pressable
        onPress={requestOpenFeedbackModal}
        style={[styles.reportBtn, { backgroundColor: theme.primary }]}
        accessibilityRole="button"
      >
        <MessageSquarePlus size={17} color={theme.onPrimary} />
        <Text style={[styles.reportBtnText, { color: theme.onPrimary }]}>
          Feedback of fout melden
        </Text>
      </Pressable>

      {!isWeb ? (
        <View style={[styles.toggleRow, { borderTopColor: theme.border }]}>
          <View style={styles.toggleLabelWrap}>
            <Smartphone size={16} color={theme.textSecondary} />
            <Text style={[styles.toggleLabel, { color: theme.textPrimary }]}>
              Schudden voor feedback
            </Text>
          </View>
          <Switch
            value={shakeEnabled}
            onValueChange={handleToggleShake}
            trackColor={{ false: theme.border, true: theme.primary }}
            thumbColor={theme.onPrimary}
          />
        </View>
      ) : null}

      <View style={[styles.toggleRow, { borderTopColor: theme.border }]}>
        <View style={styles.toggleLabelWrap}>
          <ShieldCheck size={16} color={theme.textSecondary} />
          <View style={styles.toggleTextCol}>
            <Text style={[styles.toggleLabel, { color: theme.textPrimary }]}>
              Anonieme crashrapporten
            </Text>
            <Text style={[styles.toggleSublabel, { color: theme.textMuted }]}>
              Helpt fouten oplossen via Sentry EU (zonder persoonsgegevens)
            </Text>
            <Text style={[styles.helperNotice, { color: theme.textSecondary }]}>
              Ben je jonger dan 16 jaar? Vraag eerst toestemming aan een ouder of verzorger.
            </Text>
            {needsRestart ? (
              <Text style={[styles.helperNotice, { color: theme.terracottaText }]}>
                Volledige crashrapportage is actief na opnieuw opstarten van de app.
              </Text>
            ) : null}
          </View>
        </View>
        <Switch
          value={crashReportingEnabled}
          onValueChange={handleToggleCrashReporting}
          trackColor={{ false: theme.border, true: theme.primary }}
          thumbColor={theme.onPrimary}
          accessibilityLabel="Anonieme crashrapporten"
        />
      </View>

      {pendingCount > 0 ? (
        <View style={[styles.pendingRow, { backgroundColor: theme.goldSoft }]}>
          <CloudUpload size={14} color={theme.terracottaText} />
          <Text style={[styles.pendingText, { color: theme.terracottaText }]}>
            {pendingCount === 1
              ? "1 melding wacht op internet"
              : `${pendingCount} meldingen wachten op internet`}
          </Text>
        </View>
      ) : null}

      {failedCount > 0 ? (
        <View style={[styles.failedRow, { backgroundColor: theme.primarySoft }]}>
          <View style={styles.failedLabelWrap}>
            <AlertTriangle size={14} color={theme.errorText} />
            <Text style={[styles.pendingText, { color: theme.errorText }]}>
              {failedCount === 1
                ? "1 melding kon niet worden verstuurd"
                : `${failedCount} meldingen konden niet worden verstuurd`}
            </Text>
          </View>
          <Pressable
            onPress={handleRetryFailed}
            disabled={retrying}
            accessibilityRole="button"
            style={[styles.retryChip, { borderColor: theme.error }]}
          >
            <Text style={[styles.retryChipText, { color: theme.errorText }]}>
              {retrying ? "Bezig..." : "Opnieuw"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.legalRow, { borderTopColor: theme.border }]}>
        <Pressable
          onPress={() => openExternalUrl(LEGAL_URLS.privacyPolicy)}
          accessibilityRole="link"
          hitSlop={6}
        >
          <Text style={[styles.legalLinkText, { color: theme.textSecondary }]}>
            Privacyverklaring
          </Text>
        </Pressable>
        <Pressable
          onPress={() => openExternalUrl(LEGAL_URLS.termsOfUse)}
          accessibilityRole="link"
          hitSlop={6}
        >
          <Text style={[styles.legalLinkText, { color: theme.textSecondary }]}>Voorwaarden</Text>
        </Pressable>
        <Pressable
          onPress={() => openExternalUrl(LEGAL_URLS.support)}
          accessibilityRole="link"
          hitSlop={6}
        >
          <Text style={[styles.legalLinkText, { color: theme.textSecondary }]}>Ondersteuning</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  header: {
    gap: 3,
  },
  heading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  reportBtn: {
    height: 44,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  reportBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
  },
  toggleLabelWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    paddingRight: 8,
  },
  toggleTextCol: {
    flex: 1,
    gap: 1,
  },
  toggleLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
  },
  toggleSublabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    lineHeight: 15,
  },
  helperNotice: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  pendingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  pendingText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
  failedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  failedLabelWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  retryChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  retryChipText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  legalRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  legalLinkText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textDecorationLine: "underline",
  },
});
