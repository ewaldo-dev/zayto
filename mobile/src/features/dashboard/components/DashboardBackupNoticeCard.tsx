import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronRight, Cloud, X } from "lucide-react-native";
import { PressableScale, SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface DashboardBackupNoticeCardProps {
  onOpenSettings: () => void;
  onDismiss: () => void;
}

/**
 * One-time Dashboard upgrade banner informing existing learners that progress backup
 * is enabled by default, with >= 44x44pt Settings and dismiss tap targets.
 */
export const DashboardBackupNoticeCard: React.FC<DashboardBackupNoticeCardProps> = ({
  onOpenSettings,
  onDismiss,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <SurfaceCard
      testID="dashboard-backup-upgrade-notice"
      tone="elevated"
      padding="sm"
      style={styles.card}
    >
      <View
        testID="dashboard-backup-icon-badge"
        style={[styles.iconBadge, { backgroundColor: theme.oliveSoft }]}
      >
        <Cloud size={18} color={theme.oliveText} />
      </View>

      <View style={styles.body}>
        <Text style={[styles.text, { color: theme.textPrimary }]}>
          Voortgang wordt voortaan automatisch bewaard.
        </Text>
        <PressableScale
          testID="dashboard-backup-notice-settings"
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Aanpassen"
          style={styles.linkBtn}
        >
          <Text style={[styles.linkText, { color: theme.primaryText }]}>Aanpassen</Text>
          <ChevronRight size={14} color={theme.primaryText} />
        </PressableScale>
      </View>

      <PressableScale
        testID="dashboard-backup-notice-dismiss"
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel="Melding sluiten"
        style={styles.dismissBtn}
      >
        <X size={18} color={theme.textMuted} />
      </PressableScale>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  text: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  linkBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: 44,
    paddingRight: 8,
    gap: 2,
  },
  linkText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  dismissBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
