import React from "react";
import { StyleSheet, View } from "react-native";
import { BottomSheet, NoticeBox, SheetHeader, SuryoyeButton } from "@suryoye-ui";
import type { RestorePreview } from "../hooks/useProgressTransferController";
import { describeProgressSummary } from "../model/backupCopy";

interface RestorePreviewSheetProps {
  preview: RestorePreview | null;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Compares the progress in a chosen file with the progress on this device before restoring.
 */
export function RestorePreviewSheet({ preview, onConfirm, onClose }: RestorePreviewSheetProps) {
  const replacesProgress = Boolean(preview?.current);

  return (
    <BottomSheet
      visible={preview !== null}
      onClose={onClose}
      scrollable
      testID="restore-preview-sheet"
      header={
        <SheetHeader
          title="Voortgang terugzetten?"
          subtitle={
            replacesProgress
              ? "Je huidige voortgang wordt vervangen. Zayto bewaart er eerst een kopie van op deze telefoon."
              : "Controleer of dit de voortgang is die je zoekt."
          }
          titleAccessibilityRole="header"
          onClose={onClose}
        />
      }
    >
      <View style={styles.content}>
        {preview ? (
          <NoticeBox tone="info" title="Terug te zetten voortgang">
            {describeProgressSummary(preview.incoming)}
          </NoticeBox>
        ) : null}
        {preview?.current ? (
          <NoticeBox tone="warning" title="Nu op deze telefoon">
            {describeProgressSummary(preview.current)}
          </NoticeBox>
        ) : null}
        <SuryoyeButton
          testID="restore-preview-confirm"
          label={replacesProgress ? "Vervangen en terugzetten" : "Terugzetten"}
          onPress={onConfirm}
          haptic="impact"
        />
        <SuryoyeButton
          testID="restore-preview-cancel"
          label="Annuleren"
          onPress={onClose}
          variant="secondary"
          haptic="selection"
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
    marginTop: 14,
  },
});
