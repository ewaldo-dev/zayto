import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BottomSheet, SheetHeader } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface BackupInfoSheetProps {
  visible: boolean;
  isIos: boolean;
  onClose: () => void;
}

/**
 * Explains how local-first OS progress backup works, what is excluded, and how opt-out behaves.
 */
export const BackupInfoSheet: React.FC<BackupInfoSheetProps> = ({ visible, isIos, onClose }) => {
  const theme = useSuryoyeTheme();
  const osBackupName = isIos ? "iCloud-back-up" : "Google-back-up";
  const osCloudName = isIos ? "iCloud" : "Google Drive";

  const blocks = [
    {
      title: "Automatisch via je toestel",
      body: `Zayto zet je voortgang lokaal klaar. Je toestel uploadt dit automatisch via ${osBackupName} zodra er internet is en toestelback-up aan staat.`,
    },
    {
      title: "Alleen leervoortgang en voorkeuren",
      body: "Spraakopnames, audiocaches en feedbackrapporten worden nooit meegeback-upt. Zayto ontvangt deze back-up zelf niet.",
    },
    {
      title: "Uitzetten en offline leren",
      body: `Zet je back-up uit, dan wordt het lokale bestand direct verwijderd. Een eventuele eerdere kopie in ${osCloudName} wordt bij de volgende toestelsynchronisatie bijgewerkt, of kun je direct verwijderen via je toestelinstellingen. Verwijder je de app voordat een offline sessie is geüpload, dan herstelt je toestel de vorige volledige back-up.`,
    },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrollable
      contentPaddingHorizontal={0}
      testID="backup-info-sheet"
      header={
        <SheetHeader
          title="Back-up van voortgang"
          onClose={onClose}
          titleAccessibilityRole="header"
          bordered
        />
      }
    >
      <View style={styles.content}>
        {blocks.map((block) => (
          <View key={block.title} style={styles.block}>
            <Text style={[styles.blockTitle, { color: theme.textPrimary }]}>{block.title}</Text>
            <Text style={[styles.blockBody, { color: theme.textSecondary }]}>{block.body}</Text>
          </View>
        ))}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 16,
  },
  block: {
    gap: 4,
  },
  blockTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    lineHeight: 20,
  },
  blockBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 20,
  },
});
