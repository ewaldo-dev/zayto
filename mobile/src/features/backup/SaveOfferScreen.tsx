import React from "react";
import { StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { AlertCircle, Check, FileCheck, FolderOpen, HardDrive } from "lucide-react-native";
import { NoticeBox, ResultHero, ResultSummaryLayout, SuryoyeButton } from "@suryoye-ui";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { useLinkedFileController } from "./hooks/useLinkedFileController";
import {
  describeLinkedFile,
  describeSaveOffer,
  LINKED_FILE_ERRORS_NL,
  SAVE_OFFER_FOOTNOTE_NL,
} from "./model/backupCopy";

/**
 * Optional full-screen offer (/save-progress) to choose a file that Zayto keeps up to date.
 * Shows the outcome on the same screen, so the learner always leaves with a clear end state.
 */
export default function SaveOfferScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const totalXp = useAppStore((s) => s.totalXp);
  const { link, busy, message, chooseFile } = useLinkedFileController();

  const close = () => navigateBackOrReplace(router, "/(tabs)");

  if (link) {
    const isVerified = link.error === null;
    return (
      <ResultSummaryLayout
        testID="save-offer-done"
        hero={
          <ResultHero
            icon={
              isVerified ? (
                <FileCheck size={36} color={theme.oliveText} />
              ) : (
                <HardDrive size={36} color={theme.saffronText} />
              )
            }
            title={isVerified ? "Je voortgang wordt nu bewaard" : "Je bestand is aangemaakt"}
            subtitle={
              link.error === null ? describeLinkedFile(link) : LINKED_FILE_ERRORS_NL[link.error]
            }
            tone={isVerified ? "olive" : "saffron"}
          />
        }
        actions={
          <SuryoyeButton
            testID="save-offer-close"
            label="Klaar"
            onPress={close}
            icon={<Check size={17} color={theme.onPrimary} />}
          />
        }
      />
    );
  }

  return (
    <ResultSummaryLayout
      testID="save-offer"
      hero={
        <ResultHero
          icon={<HardDrive size={36} color={theme.oliveText} />}
          title="Bewaar je voortgang"
          subtitle={describeSaveOffer(totalXp)}
        />
      }
      progress={
        message ? (
          <NoticeBox
            testID="save-offer-error"
            tone="error"
            live
            icon={<AlertCircle size={17} color={theme.errorText} />}
          >
            {message}
          </NoticeBox>
        ) : undefined
      }
      actions={
        <>
          <SuryoyeButton
            testID="save-offer-choose"
            label="Plek kiezen"
            onPress={() => void chooseFile()}
            loading={busy}
            disabled={busy}
            haptic="selection"
            icon={<FolderOpen size={17} color={theme.onPrimary} />}
          />
          <SuryoyeButton
            testID="save-offer-later"
            label="Later"
            onPress={close}
            variant="ghost"
            disabled={busy}
            haptic="selection"
          />
          <Text style={[styles.footnote, { color: theme.textMuted }]}>
            {SAVE_OFFER_FOOTNOTE_NL}
          </Text>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  footnote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
});
