import React from "react";
import { StyleSheet, View } from "react-native";
import { AlertTriangle, RefreshCw } from "lucide-react-native";
import { NoticeBox, Pill, PILL_ROW_HIT_SLOP } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SettingsToggleRow } from "../../settings/components/SettingsRow";
import { SettingsSection } from "../../settings/components/SettingsSection";
import type { useLinkedFileController } from "../hooks/useLinkedFileController";
import { describeLinkedFile, LINKED_FILE_ERRORS_NL } from "../model/backupCopy";

/**
 * Lets the learner choose a file once, after which Zayto updates it at every save point.
 */
export function LinkedFileSection({
  ctrl,
}: {
  ctrl: ReturnType<typeof useLinkedFileController>;
}) {
  const theme = useSuryoyeTheme();

  if (!ctrl.supported) return null;

  return (
    <View style={styles.section}>
      <SettingsSection title="Automatisch opslaan">
        <SettingsToggleRow
          testID="backup-linked-file-row"
          icon={<RefreshCw size={19} color={theme.textSecondary} />}
          label="Bestand automatisch bijwerken"
          sublabel="Na elke les, herhaling of toets"
          metaText={describeLinkedFile(ctrl.link)}
          noticeText={ctrl.message?.text}
          value={ctrl.link !== null}
          onValueChange={(nextValue) => void ctrl.toggle(nextValue)}
          disabled={ctrl.busy}
        />
      </SettingsSection>
      {ctrl.link?.error ? (
        <NoticeBox
          testID="backup-linked-file-error"
          tone="error"
          live
          icon={<AlertTriangle size={17} color={theme.errorText} />}
          action={
            <View style={styles.actions}>
              <Pill
                label="Probeer opnieuw"
                tone="error"
                bordered
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                disabled={ctrl.busy}
                onPress={() => void ctrl.retry()}
              />
              <Pill
                label="Andere plek kiezen"
                tone="neutral"
                bordered
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                disabled={ctrl.busy}
                onPress={() => void ctrl.chooseFile()}
              />
            </View>
          }
        >
          {LINKED_FILE_ERRORS_NL[ctrl.link.error]}
        </NoticeBox>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 8,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
