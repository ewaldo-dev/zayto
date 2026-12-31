import { StyleSheet, View } from "react-native";
import { ArrowRight, Bell, BellRing } from "lucide-react-native";
import {
  NoticeBox,
  ResultHero,
  ResultSummaryLayout,
  SheetOptionRow,
  SuryoyeButton,
} from "@suryoye-ui";
import { useSuryoyeTheme } from "../../theme/colors";
import { useReminderOfferController } from "./hooks/useReminderOfferController";
import {
  ACTIVE_REMINDER_PRESETS,
  REMINDER_PRESETS,
  REMINDER_QUIET_HINT_NL,
  REMINDER_SAVE_FAILED_NL,
} from "./model/reminderPresets";

/**
 * Optional full-screen offer (/reminder-offer) after the first passed session. The OS prompt
 * opens only after "Herinner mij"; the outcome appears here with a single way forward.
 */
export default function ReminderOfferScreen() {
  const theme = useSuryoyeTheme();
  const offer = useReminderOfferController();

  if (offer.phase !== "choose") {
    const isConfirmed = offer.phase === "confirmed";
    return (
      <ResultSummaryLayout
        flowProgressPct={offer.flowProgressPct}
        hero={
          <ResultHero
            icon={
              isConfirmed ? (
                <BellRing size={36} color={theme.oliveText} />
              ) : (
                <Bell size={36} color={theme.oliveText} />
              )
            }
            title={isConfirmed ? "Je herinnering staat aan" : "Oefen op jouw moment"}
          />
        }
        progress={
          <NoticeBox
            tone={isConfirmed ? "success" : "neutral"}
            live
            testID="reminder-offer-outcome"
          >
            {isConfirmed
              ? `${REMINDER_PRESETS[offer.preset].summaryNl}. ${REMINDER_QUIET_HINT_NL}`
              : "Geen probleem. Je kunt dit later altijd aanzetten bij Instellingen."}
          </NoticeBox>
        }
        actions={
          <SuryoyeButton
            testID="reminder-offer-continue"
            label="Doorgaan"
            onPress={offer.leave}
            trailingIcon={ArrowRight}
          />
        }
      />
    );
  }

  return (
    <ResultSummaryLayout
      flowProgressPct={offer.flowProgressPct}
      hero={
        <ResultHero
          icon={<Bell size={36} color={theme.oliveText} />}
          title="Zal ik je af en toe herinneren?"
          subtitle="Kies een moment dat bij je past."
        />
      }
      progress={
        <View style={styles.options} accessibilityRole="radiogroup">
          {ACTIVE_REMINDER_PRESETS.map((preset) => (
            <SheetOptionRow
              key={preset}
              title={REMINDER_PRESETS[preset].titleNl}
              subtitle={REMINDER_PRESETS[preset].timeNl}
              selected={offer.preset === preset}
              accessibilityRole="radio"
              disabled={offer.busy}
              onPress={() => offer.setPreset(preset)}
            />
          ))}
          {offer.saveFailed ? (
            <NoticeBox tone="warning" live>
              {REMINDER_SAVE_FAILED_NL}
            </NoticeBox>
          ) : null}
        </View>
      }
      actions={
        <>
          <SuryoyeButton
            testID="reminder-offer-accept"
            label="Herinner mij"
            onPress={offer.accept}
            loading={offer.busy}
            disabled={offer.busy}
            haptic="selection"
            icon={Bell}
          />
          <SuryoyeButton
            testID="reminder-offer-later"
            label="Later"
            onPress={offer.leave}
            variant="ghost"
            disabled={offer.busy}
            haptic="selection"
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  options: { gap: 8 },
});
