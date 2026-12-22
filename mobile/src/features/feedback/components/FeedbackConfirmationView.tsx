import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AlertTriangle, CheckCircle2, CloudUpload } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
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

  const iconBg = isSent ? theme.oliveSoft : isError ? theme.primarySoft : theme.goldSoft;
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
      <View style={[styles.confirmIconCircle, { backgroundColor: iconBg }]}>
        {isSent ? (
          <CheckCircle2 size={32} color={theme.successText} />
        ) : isError ? (
          <AlertTriangle size={32} color={theme.errorText} />
        ) : (
          <CloudUpload size={32} color={theme.terracottaText} />
        )}
      </View>
      <Text style={[styles.confirmTitle, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={[styles.confirmBody, { color: theme.textSecondary }]}>{body}</Text>
      {isError ? (
        <Pressable
          onPress={onRetry}
          style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>Probeer opnieuw</Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={onClose}
          style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>Sluiten</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  confirmationBox: {
    alignItems: "center",
    paddingVertical: 16,
    paddingBottom: 28,
    gap: 12,
  },
  confirmIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
    textAlign: "center",
  },
  confirmBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 6,
  },
  primaryBtn: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
});
