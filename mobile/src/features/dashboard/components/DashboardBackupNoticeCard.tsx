import React from "react";
import { StyleSheet, View } from "react-native";
import { HardDrive } from "lucide-react-native";
import { NoticeBox, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";

interface DashboardBackupNoticeCardProps {
  text: string;
  onOpenBackup: () => void;
  /** Omitted while the learner still has to save a file before leaving a beta build. */
  onDismiss?: () => void;
}

/**
 * Dashboard notice asking learners to save their progress before uninstalling or switching
 * phones. The buttons wrap below each other on narrow screens and with large system fonts.
 */
export const DashboardBackupNoticeCard: React.FC<DashboardBackupNoticeCardProps> = ({
  text,
  onOpenBackup,
  onDismiss,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <NoticeBox
      testID="dashboard-backup-upgrade-notice"
      tone="warning"
      icon={<HardDrive size={18} color={theme.warningText} />}
      style={styles.card}
      action={
        <View style={styles.actions}>
          <SuryoyeButton
            testID="dashboard-backup-notice-settings"
            label="Voortgang opslaan"
            onPress={onOpenBackup}
            variant="secondary"
            size="sm"
          />
          {onDismiss ? (
            <SuryoyeButton
              testID="dashboard-backup-notice-dismiss"
              label="Sluiten"
              accessibilityLabel="Melding sluiten"
              onPress={onDismiss}
              variant="ghost"
              size="sm"
            />
          ) : null}
        </View>
      }
    >
      {text}
    </NoticeBox>
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
