import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, Mic, MoveLeft, ShieldCheck, WifiOff } from "lucide-react-native";
import { SuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";

interface OnboardingWelcomeStepProps {
  theme: SuryoyeTheme;
  legalAccepted: boolean;
  onToggleLegal: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

const TRUST_POINTS = [
  { key: "account", icon: ShieldCheck, labelNl: "Geen account nodig" },
  { key: "offline", icon: WifiOff, labelNl: "Voortgang blijft lokaal op je toestel" },
  { key: "mic", icon: Mic, labelNl: "Spraakopnames verlaten je telefoon nooit" },
] as const;

export function OnboardingWelcomeStep({
  theme,
  legalAccepted,
  onToggleLegal,
  onOpenPrivacy,
  onOpenTerms,
}: OnboardingWelcomeStepProps) {
  return (
    <View style={styles.stepWrap}>
      <View
        style={[
          styles.heroVisualCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.heroSerto, { color: theme.textPrimary }]}>{padSertoText("ܫܠܳܡܐ")}</Text>
        <Text style={[styles.heroLatin, { color: theme.primary }]}>Šlomo (Hallo)</Text>

        <View style={[styles.rtlRow, { backgroundColor: theme.primarySoft }]}>
          <MoveLeft size={16} color={theme.primary} strokeWidth={2.2} />
          <Text style={[styles.rtlText, { color: theme.primary }]}>Lees van rechts naar links</Text>
        </View>
      </View>

      <Text style={[styles.kicker, { color: theme.primary }]}>WELKOM BIJ ZAYTO</Text>
      <Text style={[styles.title, { color: theme.textPrimary }]}>
        Leer stap voor stap Surayt lezen
      </Text>
      <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
        Je begint met kleine rondes van 2 tot 3 letters, helemaal op jouw eigen tempo.
      </Text>

      <View
        style={[styles.trustCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        {TRUST_POINTS.map((item) => {
          const IconComponent = item.icon;
          return (
            <View key={item.key} style={styles.trustRow}>
              <IconComponent size={15} color={theme.olive} strokeWidth={2.1} />
              <Text style={[styles.trustText, { color: theme.textSecondary }]}>{item.labelNl}</Text>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={onToggleLegal}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: legalAccepted }}
        accessibilityLabel="Akkoord met privacyverklaring en gebruikersvoorwaarden"
        style={[
          styles.consentCard,
          {
            backgroundColor: legalAccepted ? theme.primarySoft : theme.surfaceElevated,
            borderColor: legalAccepted ? theme.primary : theme.border,
          },
        ]}
      >
        <View
          style={[
            styles.checkbox,
            {
              borderColor: legalAccepted ? theme.primary : theme.textMuted,
              backgroundColor: legalAccepted ? theme.primary : "transparent",
            },
          ]}
        >
          {legalAccepted && <Check size={14} color="#FFFFFF" strokeWidth={2.6} />}
        </View>
        <Text style={[styles.consentText, { color: theme.textPrimary }]}>
          Ik ga akkoord met de{" "}
          <Text
            onPress={onOpenPrivacy}
            accessibilityRole="link"
            style={[styles.consentLink, { color: theme.primary }]}
          >
            privacyverklaring
          </Text>{" "}
          en{" "}
          <Text
            onPress={onOpenTerms}
            accessibilityRole="link"
            style={[styles.consentLink, { color: theme.primary }]}
          >
            gebruikersvoorwaarden
          </Text>
          .
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  heroVisualCard: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 18,
  },
  heroSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 52,
    lineHeight: 80,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  heroLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    marginTop: 2,
    marginBottom: 12,
  },
  rtlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  rtlText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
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
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 320,
  },
  trustCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 8,
    marginTop: 16,
  },
  trustRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  trustText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  consentCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginTop: 14,
    minHeight: 52,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
  },
  consentText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    flex: 1,
  },
  consentLink: {
    fontFamily: SURAYT_FONTS.latinBold,
    textDecorationLine: "underline",
  },
});
