import { Pressable, StyleSheet, Text, View } from "react-native";
import { CheckCircle2, Mic, Settings, ShieldCheck } from "lucide-react-native";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export type OnboardingMicStatus = "idle" | "requesting" | "granted" | "denied";

interface OnboardingMicStepProps {
  theme: SuryoyeTheme;
  micStatus: OnboardingMicStatus;
  canAskAgain?: boolean;
  onOpenSettings?: () => void;
}

export function OnboardingMicStep({
  theme,
  micStatus,
  canAskAgain = true,
  onOpenSettings,
}: OnboardingMicStepProps) {
  const isGranted = micStatus === "granted";
  const isDenied = micStatus === "denied";

  return (
    <View style={styles.stepWrap}>
      <View
        style={[
          styles.iconBadge,
          { backgroundColor: isGranted ? theme.oliveSoft : theme.primarySoft },
        ]}
      >
        {isGranted ? (
          <CheckCircle2 size={30} color={theme.success} />
        ) : (
          <Mic size={30} color={theme.primary} />
        )}
      </View>

      <Text style={[styles.kicker, { color: theme.primary }]}>UITSPRAAK OEFENEN</Text>
      <Text style={[styles.title, { color: theme.textPrimary }]}>
        Oefen je uitspraak met de microfoon
      </Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
        Spreek Surayt-woorden hardop in en vergelijk je uitspraak direct met de voorbeeldstem.
      </Text>

      <View
        style={[
          styles.privacyBox,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <ShieldCheck size={18} color={theme.olive} strokeWidth={2.1} />
        <Text style={[styles.privacyText, { color: theme.textSecondary }]}>
          Je opnames blijven 100% lokaal op je toestel en worden nooit opgeslagen of verstuurd.
        </Text>
      </View>

      {isGranted && (
        <View
          style={[styles.statusBox, { backgroundColor: theme.oliveSoft, borderColor: theme.olive }]}
        >
          <Text style={[styles.statusText, { color: theme.textPrimary }]}>
            Microfoon is ingeschakeld. Je kunt direct hardop mee-oefenen.
          </Text>
        </View>
      )}

      {isDenied && (
        <View
          style={[styles.statusBox, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.statusText, { color: theme.textSecondary }]}>
            Geen probleem. Je kunt stil oefenen en de microfoon later altijd aanzetten in je
            toestelinstellingen.
          </Text>
          {!canAskAgain && onOpenSettings && (
            <Pressable
              onPress={onOpenSettings}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.settingsBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surfaceElevated,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Settings size={15} color={theme.textPrimary} />
              <Text style={[styles.settingsBtnText, { color: theme.textPrimary }]}>
                Open instellingen
              </Text>
            </Pressable>
          )}
        </View>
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
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 320,
  },
  privacyBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginTop: 20,
  },
  privacyText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    flex: 1,
  },
  statusBox: {
    width: "100%",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 14,
  },
  statusText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  settingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 12,
  },
  settingsBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});
