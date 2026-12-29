import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronRight, HardDrive, X } from "lucide-react-native";
import { PressableScale, SurfaceCard } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface DashboardBackupNoticeCardProps {
  text: string;
  onOpenBackup: () => void;
  /** Omitted while the learner still has to save a file before leaving a beta build. */
  onDismiss?: () => void;
}

/**
 * Dashboard notice asking learners to save their progress before uninstalling or switching
 * phones, with >= 44x44pt save and dismiss tap targets.
 */
export const DashboardBackupNoticeCard: React.FC<DashboardBackupNoticeCardProps> = ({
  text,
  onOpenBackup,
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
        style={[styles.iconBadge, { backgroundColor: theme.goldSoft }]}
      >
        <HardDrive size={18} color={theme.warningText} />
      </View>

      <View style={styles.body}>
        <Text style={[styles.text, { color: theme.textPrimary }]}>{text}</Text>
        <PressableScale
          testID="dashboard-backup-notice-settings"
          onPress={onOpenBackup}
          accessibilityRole="button"
          accessibilityLabel="Voortgang opslaan"
          style={styles.linkBtn}
        >
          <Text style={[styles.linkText, { color: theme.primaryText }]}>Voortgang opslaan</Text>
          <ChevronRight size={14} color={theme.primaryText} />
        </PressableScale>
      </View>

      {onDismiss ? (
        <PressableScale
          testID="dashboard-backup-notice-dismiss"
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Melding sluiten"
          style={styles.dismissBtn}
        >
          <X size={18} color={theme.textMuted} />
        </PressableScale>
      ) : null}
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
