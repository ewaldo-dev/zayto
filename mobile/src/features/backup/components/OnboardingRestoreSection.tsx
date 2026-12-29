import React, { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { FileUp, History } from "lucide-react-native";
import { NoticeBox, SuryoyeButton } from "@suryoye-ui";
import { progressBackupRepository } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { useExclusiveTask } from "../hooks/useExclusiveTask";
import { useProgressTransferController } from "../hooks/useProgressTransferController";
import { FRESH_START_NOTE_NL, RESTORE_ISSUE_MESSAGES_NL } from "../model/backupCopy";
import { RestorePreviewSheet } from "./RestorePreviewSheet";
import { TransferMessageBox } from "./TransferMessageBox";

/**
 * Lets returning learners restore a saved file during onboarding, before new progress can
 * replace an older automatic copy.
 */
export function OnboardingRestoreSection() {
  const theme = useSuryoyeTheme();
  const transfer = useProgressTransferController(useExclusiveTask());
  const [restoreIssue] = useState(() => progressBackupRepository.getRestoreIssue());

  if (Platform.OS === "web") return null;

  return (
    <View style={styles.section} testID="onboarding-restore-section">
      <NoticeBox
        tone="info"
        title="Al eerder geleerd?"
        icon={<History size={17} color={theme.primaryText} />}
      >
        {restoreIssue ? RESTORE_ISSUE_MESSAGES_NL[restoreIssue] : FRESH_START_NOTE_NL}
      </NoticeBox>
      <SuryoyeButton
        testID="onboarding-restore-file"
        label="Terugzetten uit bestand"
        onPress={() => void transfer.pickImport()}
        loading={transfer.busy === "import"}
        disabled={transfer.busy !== null}
        variant="secondary"
        size="sm"
        haptic="selection"
        icon={<FileUp size={16} color={theme.textPrimary} />}
      />
      <TransferMessageBox message={transfer.message} />
      <RestorePreviewSheet
        preview={transfer.preview}
        onConfirm={transfer.confirmRestore}
        onClose={transfer.cancelRestore}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    width: "100%",
    gap: 8,
    marginTop: 16,
  },
});
