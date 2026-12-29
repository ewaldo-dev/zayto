import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertTriangle, Download, FileUp, HardDrive, RotateCcw } from "lucide-react-native";
import {
  NoticeBox,
  Pill,
  PILL_ROW_HIT_SLOP,
  SectionHeader,
  SurfaceCard,
  SuryoyeButton,
} from "@suryoye-ui";
import { formatBackupTimestampRelative } from "../../core/backup/backupTimestampFormatter";
import { isBetaRequiringReinstall } from "../../core/config/releaseChannel";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { SettingsActionRow, SettingsToggleRow } from "../settings/components/SettingsRow";
import { SettingsSection } from "../settings/components/SettingsSection";
import { SettingsTopBar } from "../settings/components/SettingsTopBar";
import { LinkedFileSection } from "./components/LinkedFileSection";
import { RestorePreviewSheet } from "./components/RestorePreviewSheet";
import { TransferMessageBox } from "./components/TransferMessageBox";
import { useAutomaticCopyController } from "./hooks/useAutomaticCopyController";
import { useExclusiveTask } from "./hooks/useExclusiveTask";
import { useLinkedFileController } from "./hooks/useLinkedFileController";
import { useProgressTransferController } from "./hooks/useProgressTransferController";
import {
  BACKUP_SCREEN_TITLE_NL,
  BETA_REINSTALL_WARNING_NL,
  describeAutomaticCopy,
  LINKED_UNINSTALL_WARNING_NL,
  RESTORE_ISSUE_MESSAGES_NL,
  UNINSTALL_WARNING_NL,
} from "./model/backupCopy";

/**
 * Save and restore screen (/settings/backup). The manual file is the primary, verifiable way
 * to keep progress; the automatic device copy is presented as an unconfirmed extra.
 */
export default function BackupScreen() {
  const theme = useSuryoyeTheme();
  const task = useExclusiveTask();
  const transfer = useProgressTransferController(task);
  const linkedFile = useLinkedFileController(task);
  const copy = useAutomaticCopyController();
  const hasWorkingLink = useAppStore(
    (s) => s.linkedProgressFile !== null && s.linkedProgressFile.error === null
  );
  const lastExportAtMs = useAppStore((s) => s.lastManualExportAtMs);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <SettingsTopBar title={BACKUP_SCREEN_TITLE_NL} fallbackHref="/settings" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <NoticeBox
          testID="backup-uninstall-warning"
          tone="warning"
          icon={<AlertTriangle size={17} color={theme.warningText} />}
        >
          {hasWorkingLink
            ? LINKED_UNINSTALL_WARNING_NL
            : isBetaRequiringReinstall()
              ? BETA_REINSTALL_WARNING_NL
              : UNINSTALL_WARNING_NL}
        </NoticeBox>

        {copy.restoreIssue ? (
          <NoticeBox
            testID="backup-restore-issue"
            tone="info"
            icon={<AlertTriangle size={17} color={theme.primaryText} />}
            action={
              <View style={styles.issueActions}>
                {copy.restoreIssue === "restore_available" ? (
                  <Pill
                    label="Bekijken"
                    tone="primary"
                    haptic
                    hitSlop={PILL_ROW_HIT_SLOP}
                    disabled={transfer.busy !== null}
                    onPress={transfer.openWaitingSnapshot}
                  />
                ) : null}
                <Pill
                  label={copy.restoreIssue === "corrupt" ? "Begrepen" : "Huidige voortgang houden"}
                  tone="neutral"
                  bordered
                  haptic
                  hitSlop={PILL_ROW_HIT_SLOP}
                  disabled={transfer.busy !== null}
                  onPress={copy.keepCurrentProgress}
                />
              </View>
            }
          >
            {RESTORE_ISSUE_MESSAGES_NL[copy.restoreIssue]}
          </NoticeBox>
        ) : null}

        <LinkedFileSection ctrl={linkedFile} />

        <View style={styles.section}>
          <SectionHeader variant="title" title="Zelf opslaan" style={styles.sectionHeader} />
          <SurfaceCard style={styles.card}>
            <Text style={[styles.body, { color: theme.textSecondary }]}>
              Sla je voortgang op in een bestand, bijvoorbeeld in Google Drive of op je computer.
              Daarmee zet je alles terug, ook op een andere telefoon. Het bestand is niet
              versleuteld.
            </Text>
            <Text
              testID="backup-last-export"
              style={[styles.lastExport, { color: theme.textPrimary }]}
            >
              {lastExportAtMs === null
                ? "Nog niet zelf opgeslagen"
                : `Laatst zelf opgeslagen: ${formatBackupTimestampRelative(lastExportAtMs)}`}
            </Text>
            <SuryoyeButton
              testID="backup-export"
              label="Opslaan als bestand"
              onPress={() => void transfer.exportProgress()}
              loading={transfer.busy === "export"}
              disabled={transfer.busy !== null}
              haptic="selection"
              icon={<Download size={17} color={theme.onPrimary} />}
            />
            <SuryoyeButton
              testID="backup-import"
              label="Terugzetten uit bestand"
              onPress={() => void transfer.pickImport()}
              loading={transfer.busy === "import"}
              disabled={transfer.busy !== null}
              variant="secondary"
              haptic="selection"
              icon={<FileUp size={17} color={theme.textPrimary} />}
            />
            <TransferMessageBox message={transfer.message} />
          </SurfaceCard>
        </View>

        <SettingsSection title="Extra kopie">
          <SettingsToggleRow
            testID="backup-automatic-row"
            icon={<HardDrive size={19} color={theme.textSecondary} />}
            label="Kopie via je toestel"
            sublabel="Een extra, zonder garantie"
            metaText={describeAutomaticCopy({
              isIos: Platform.OS === "ios",
              enabled: copy.enabled,
              lastWrittenAtMs: copy.lastWrittenAtMs,
            })}
            noticeText={
              copy.settingFailed
                ? "Je keuze kon niet worden opgeslagen. Probeer het opnieuw."
                : undefined
            }
            value={copy.enabled}
            onValueChange={copy.toggleEnabled}
            accessibilityLabel="Automatische kopie via je toestel"
          />
          {copy.safetyCopyAvailable ? (
            <SettingsActionRow
              icon={<RotateCcw size={19} color={theme.textSecondary} />}
              label="Vorige voortgang bekijken"
              sublabel="Van voor de laatste keer terugzetten"
              onPress={transfer.openSafetyCopy}
              disabled={transfer.busy !== null}
              showDivider
            />
          ) : null}
          {copy.setAsideCopyAvailable ? (
            <SettingsActionRow
              icon={<RotateCcw size={19} color={theme.textSecondary} />}
              label="Opzijgezette kopie bekijken"
              sublabel="Een automatische kopie die niet is teruggezet"
              onPress={transfer.openSetAsideCopy}
              disabled={transfer.busy !== null}
              showDivider
            />
          ) : null}
        </SettingsSection>

        {copy.writeFailed ? (
          <NoticeBox
            testID="backup-write-failed"
            tone="error"
            live
            icon={<AlertTriangle size={17} color={theme.errorText} />}
            action={
              <Pill label="Probeer opnieuw" tone="error" bordered onPress={copy.retryWrite} />
            }
          >
            De automatische kopie is mislukt. Sla je voortgang voor de zekerheid zelf op.
          </NoticeBox>
        ) : null}
      </ScrollView>

      <RestorePreviewSheet
        preview={transfer.preview}
        onConfirm={transfer.confirmRestore}
        onClose={transfer.cancelRestore}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 18,
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    paddingHorizontal: 4,
  },
  card: {
    gap: 12,
  },
  body: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 20,
  },
  lastExport: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 19,
  },
  issueActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
