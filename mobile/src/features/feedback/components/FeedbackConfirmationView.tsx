import React from "react";
import { StyleSheet, View } from "react-native";
import { AlertTriangle, CheckCircle2, CloudUpload } from "lucide-react-native";
import { ResultHero, ResultHeroTone } from "../../../components/suryoye-ui/ResultHero";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { FeedbackSubmitResult } from "../model/feedbackTypes";

interface FeedbackConfirmationViewProps {
  submitResult: FeedbackSubmitResult;
  bottomSafePad: number;
  onClose: () => void;
  onRetry: () => void;
}

/**
 * Confirmation and error state view for the in-app feedback modal.
 */
export function FeedbackConfirmationView({
  submitResult,
  bottomSafePad,
  onClose,
  onRetry,
}: FeedbackConfirmationViewProps) {
  const theme = useSuryoyeTheme();
  const isSent = submitResult.delivery === "sent";
  const isError = submitResult.delivery === "error";
  const isUnconfigured = submitResult.delivery === "queued_unconfigured";
  const isNoConsent = submitResult.delivery === "queued_no_consent";

  const heroTone: ResultHeroTone = isSent ? "olive" : isError ? "primary" : "saffron";
  const title = isSent
    ? "Bedankt voor je feedback"
    : isError
      ? "Opslaan mislukt"
      : isUnconfigured
        ? "Feedback lokaal opgeslagen"
        : isNoConsent
          ? "Feedback wacht op akkoord"
          : "Feedback opgeslagen";
  const body = isSent
    ? "Je melding is direct verstuurd. Bedankt voor het helpen verbeteren van Zayto."
    : isError
      ? "Je melding kon niet worden opgeslagen. Probeer het opnieuw."
      : isUnconfigured
        ? "Je melding staat lokaal opgeslagen. Verzending naar de server is in deze appversie nog niet ingeschakeld."
        : isNoConsent
          ? "Accepteer eerst de privacyverklaring en voorwaarden om je melding te kunnen versturen."
          : "Je melding staat veilig opgeslagen en wordt automatisch verstuurd zodra je internet hebt.";

  return (
    <View style={[styles.confirmationBox, { paddingBottom: bottomSafePad }]}>
      <ResultHero
        icon={
          isSent ? (
            <CheckCircle2 size={32} color={theme.successText} />
          ) : isError ? (
            <AlertTriangle size={32} color={theme.errorText} />
          ) : (
            <CloudUpload size={32} color={theme.terracottaText} />
          )
        }
        title={title}
        subtitle={body}
        tone={heroTone}
        size="sm"
      />
      <SuryoyeButton
        label={isError ? "Probeer opnieuw" : "Sluiten"}
        variant="primary"
        haptic="none"
        onPress={isError ? onRetry : onClose}
        style={styles.fullWidthBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  confirmationBox: {
    alignItems: "center",
    paddingVertical: 16,
    paddingBottom: 28,
    gap: 18,
  },
  fullWidthBtn: {
    width: "100%",
  },
});
