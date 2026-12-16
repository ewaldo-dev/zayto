import React from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { CloudUpload, MessageSquarePlus, Smartphone } from "lucide-react-native";
import { feedbackRepository } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

/**
 * Compact feedback card for StatsScreen allowing users to open the feedback
 * modal manually, toggle shake-to-report, and view offline queue status.
 */
export function FeedbackSettingsCard() {
  const theme = useSuryoyeTheme();
  const shakeEnabled = useAppStore((s) => s.feedbackShakeEnabled);
  const pendingCount = useAppStore((s) => s.pendingFeedbackCount);
  const setShakeEnabled = useAppStore((s) => s.setFeedbackShakeEnabled);
  const requestOpenFeedbackModal = useAppStore((s) => s.requestOpenFeedbackModal);

  const handleToggleShake = (nextValue: boolean) => {
    setShakeEnabled(nextValue);
    try {
      feedbackRepository.setShakeEnabled(nextValue);
    } catch (err) {
      console.warn("Failed to persist shake feedback preference:", err);
    }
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
          Maak een screenshot of schud met je telefoon om een fout of vertaling te melden
        </Text>
      </View>

      <Pressable
        onPress={requestOpenFeedbackModal}
        style={[styles.reportBtn, { backgroundColor: theme.primary }]}
        accessibilityRole="button"
      >
        <MessageSquarePlus size={17} color="#FFFFFF" />
        <Text style={styles.reportBtnText}>Feedback of fout melden</Text>
      </Pressable>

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
          thumbColor="#FFFFFF"
        />
      </View>

      {pendingCount > 0 ? (
        <View style={[styles.pendingRow, { backgroundColor: theme.goldSoft }]}>
          <CloudUpload size={14} color={theme.terracotta} />
          <Text style={[styles.pendingText, { color: theme.terracotta }]}>
            {pendingCount === 1
              ? "1 melding wacht op internet"
              : `${pendingCount} meldingen wachten op internet`}
          </Text>
        </View>
      ) : null}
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
    color: "#FFFFFF",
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
  },
  toggleLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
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
  },
});
