import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowRight, Check, Download, FileCheck, FolderOpen, HardDrive } from "lucide-react-native";
import { ResultHero, ResultSummaryLayout, SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import { useAppStore } from "../../store/useAppStore";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";
import { SettingsToggleRow } from "../settings/components/SettingsRow";
import { TransferMessageBox } from "./components/TransferMessageBox";
import { useAutomaticCopyToggle } from "./hooks/useAutomaticCopyController";
import { useSaveOfferController } from "./hooks/useSaveOfferController";
import { describeSaveOffer, SAVE_OFFER_FOOTNOTE_NL } from "./model/backupCopy";

/**
 * Optional full-screen offer (/save-progress) after the first passed lesson: Android links a
 * file that Zayto keeps up to date, iOS saves a file once. The outcome appears on the same
 * screen, so the learner always continues from a clear end state.
 */
export default function SaveOfferScreen() {
  const theme = useSuryoyeTheme();
  const totalXp = useAppStore((s) => s.totalXp);
  const offer = useSaveOfferController();
  const copy = useAutomaticCopyToggle();

  if (offer.outcome) {
    const { verified, title, detail } = offer.outcome;
    return (
      <ResultSummaryLayout
        hero={
          <ResultHero
            icon={
              verified ? (
                <FileCheck size={36} color={theme.oliveText} />
              ) : (
                <HardDrive size={36} color={theme.saffronText} />
              )
            }
            title={title}
            subtitle={detail}
            tone={verified ? "olive" : "saffron"}
          />
        }
        actions={
          <SuryoyeButton
            testID="save-offer-close"
            label={offer.hasNextLesson ? "Start volgende les" : "Klaar"}
            onPress={offer.leave}
            disabled={offer.busy}
            icon={offer.hasNextLesson ? undefined : <Check size={17} color={theme.onPrimary} />}
            trailingIcon={
              offer.hasNextLesson ? <ArrowRight size={17} color={theme.onPrimary} /> : undefined
            }
          />
        }
      />
    );
  }

  const SaveIcon = offer.canLinkFile ? FolderOpen : Download;

  return (
    <ResultSummaryLayout
      hero={
        <ResultHero
          icon={<HardDrive size={36} color={theme.oliveText} />}
          title="Bewaar je voortgang"
          subtitle={describeSaveOffer(totalXp, offer.canLinkFile)}
        />
      }
      progress={offer.message ? <TransferMessageBox message={offer.message} /> : undefined}
      actions={
        <>
          <SuryoyeButton
            testID="save-offer-choose"
            label={offer.canLinkFile ? "Plek kiezen" : "Opslaan als bestand"}
            onPress={offer.save}
            loading={offer.busy}
            disabled={offer.busy}
            haptic="selection"
            icon={<SaveIcon size={17} color={theme.onPrimary} />}
          />
          <SuryoyeButton
            testID="save-offer-later"
            label="Later"
            onPress={offer.leave}
            variant="ghost"
            disabled={offer.busy}
            haptic="selection"
          />
          <View style={styles.extra}>
            <SurfaceCard padding="none">
              <SettingsToggleRow
                testID="save-offer-automatic-copy"
                icon={<HardDrive size={19} color={theme.textSecondary} />}
                label="Kopie via je toestel"
                sublabel="Een extra, zonder garantie"
                noticeText={
                  copy.settingFailed
                    ? "Je keuze kon niet worden opgeslagen. Probeer het opnieuw."
                    : undefined
                }
                value={copy.enabled}
                onValueChange={copy.toggleEnabled}
                accessibilityLabel="Automatische kopie via je toestel"
                disabled={offer.busy}
              />
            </SurfaceCard>
            <Text style={[styles.footnote, { color: theme.textMuted }]}>
              {SAVE_OFFER_FOOTNOTE_NL}
            </Text>
          </View>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  extra: {
    gap: 12,
    marginTop: 12,
  },
  footnote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
});
