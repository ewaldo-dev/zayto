import { Platform, StyleSheet, Text, View } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { NoticeBox } from "@suryoye-ui";
import type { BackupRestoreIssue } from "../../../core/backup/progressBackupModel";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { TransferMessageBox } from "../../backup/components/TransferMessageBox";
import type { TransferMessage } from "../../backup/hooks/useExclusiveTask";
import {
  NO_FILE_WARNING_NL,
  RESTORE_FILE_LABEL_NL,
  RESTORE_ISSUE_MESSAGES_NL,
} from "../../backup/model/backupCopy";
import { OnboardingStepIntro } from "./OnboardingStepIntro";

interface InstructionStep {
  before: string;
  emphasis?: string;
  after?: string;
}

const CLOUD_FOLDER_NL = Platform.OS === "ios" ? "iCloud Drive" : "Google Drive";

const STEPS: InstructionStep[] = [
  { before: "Tik op ", emphasis: RESTORE_FILE_LABEL_NL, after: "." },
  {
    before: "Zoek het bestand waarvan de naam begint met ",
    emphasis: "zayto-voortgang",
    after: `. Kijk bijvoorbeeld in ${CLOUD_FOLDER_NL} of bij Downloads.`,
  },
  { before: "Controleer je voortgang en bevestig." },
];

interface OnboardingRestoreStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  restoreIssue: BackupRestoreIssue | null;
  message: TransferMessage | null;
}

/** Explains how a returning learner finds the saved file; the buttons are in the dock. */
export function OnboardingRestoreStep({
  theme,
  compact = false,
  restoreIssue,
  message,
}: OnboardingRestoreStepProps) {
  return (
    <View style={styles.stepWrap} testID="onboarding-restore-step">
      <OnboardingStepIntro
        theme={theme}
        compact={compact}
        title="Zet je voortgang terug"
        subtitle="Met je opgeslagen bestand ga je verder waar je gebleven was."
      />

      <View style={styles.steps}>
        {STEPS.map(({ before, emphasis, after }, index) => (
          <View key={before} accessible style={styles.step}>
            <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.badgeText, { color: theme.primaryText }]}>{index + 1}</Text>
            </View>
            <Text style={[styles.stepText, { color: theme.textPrimary }]}>
              {before}
              {emphasis ? <Text style={styles.emphasis}>{emphasis}</Text> : null}
              {after}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.notices}>
        <NoticeBox tone="info" icon={<AlertTriangle size={17} color={theme.primaryText} />}>
          {restoreIssue ? RESTORE_ISSUE_MESSAGES_NL[restoreIssue] : NO_FILE_WARNING_NL}
        </NoticeBox>
        <TransferMessageBox message={message} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  steps: { width: "100%", gap: 12 },
  step: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  badge: {
    minWidth: 28,
    minHeight: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  stepText: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    paddingTop: 3,
  },
  emphasis: { fontFamily: SURAYT_FONTS.latinBold },
  notices: { width: "100%", gap: 8, marginTop: 18 },
});
