import { StyleSheet, Text, View } from "react-native";
import { CheckCircle2, Mic, ShieldCheck } from "lucide-react-native";
import { NoticeBox, OpenSettingsButton } from "@suryoye-ui";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type OnboardingMicStatus = "idle" | "requesting" | "granted" | "denied";

interface OnboardingMicStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  micStatus: OnboardingMicStatus;
  canAskAgain?: boolean;
  onOpenSettings?: () => void;
}

export function OnboardingMicStep({
  theme,
  compact = false,
  micStatus,
  canAskAgain = true,
  onOpenSettings,
}: OnboardingMicStepProps) {
  const isGranted = micStatus === "granted";
  const isDenied = micStatus === "denied";

  return (
    <View style={styles.stepWrap} testID="onboarding-mic-step">
      <View
        style={[
          styles.iconBadge,
          compact && styles.iconBadgeCompact,
          { backgroundColor: isGranted ? theme.oliveSoft : theme.primarySoft },
        ]}
      >
        {isGranted ? (
          <CheckCircle2 size={compact ? 24 : 30} color={theme.successText} />
        ) : (
          <Mic size={compact ? 24 : 30} color={theme.primaryText} />
        )}
      </View>

      <Text style={[styles.kicker, { color: theme.primaryText }]}>UITSPRAAK OEFENEN</Text>
      <Text style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}>
        Oefen je uitspraak met de microfoon
      </Text>
      <Text
        style={[styles.subtitle, compact && styles.subtitleCompact, { color: theme.textSecondary }]}
      >
        Spreek Surayt-woorden hardop in en vergelijk je uitspraak direct met de voorbeeldstem.
      </Text>

      <NoticeBox
        testID="onboarding-mic-privacy-box"
        tone="neutral"
        icon={<ShieldCheck size={18} color={theme.oliveText} strokeWidth={2.1} />}
        style={[styles.privacyBox, compact && styles.privacyBoxCompact]}
      >
        Je opnames blijven 100% lokaal op je toestel en worden nooit opgeslagen of verstuurd.
      </NoticeBox>

      {isGranted && (
        <NoticeBox tone="success" live style={styles.statusBox}>
          Microfoon is ingeschakeld. Je kunt direct hardop mee-oefenen.
        </NoticeBox>
      )}

      {isDenied && (
        <NoticeBox
          tone="neutral"
          live
          style={styles.statusBox}
          action={
            !canAskAgain && onOpenSettings ? (
              <OpenSettingsButton onPress={onOpenSettings} />
            ) : undefined
          }
        >
          Geen probleem. Je kunt zonder microfoon oefenen en de microfoon later altijd aanzetten in
          je toestelinstellingen.
        </NoticeBox>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  iconBadgeCompact: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginBottom: 10,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    lineHeight: 29,
    textAlign: "center",
    maxWidth: 260,
    alignSelf: "center",
    marginBottom: 10,
  },
  titleCompact: {
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 320,
  },
  subtitleCompact: {
    fontSize: 13,
    lineHeight: 19,
  },
  privacyBox: {
    width: "100%",
    marginTop: 20,
  },
  privacyBoxCompact: {
    paddingVertical: 10,
    marginTop: 12,
  },
  statusBox: {
    width: "100%",
    marginTop: 14,
  },
});
