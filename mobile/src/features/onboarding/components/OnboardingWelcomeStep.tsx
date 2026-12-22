import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Check, Mic, ShieldCheck, WifiOff } from "lucide-react-native";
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
      <Image
        source={require("../../../../assets/images/splash-icon.png")}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="Zayto logo"
      />

      <Text style={[styles.heroSerto, { color: theme.textPrimary }]}>{padSertoText("ܫܠܳܡܐ")}</Text>
      <Text style={[styles.heroLatin, { color: theme.primaryText }]}>Šlomo (Hallo)</Text>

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
              <IconComponent size={15} color={theme.oliveText} strokeWidth={2.1} />
              <Text style={[styles.trustText, { color: theme.textSecondary }]}>{item.labelNl}</Text>
            </View>
          );
        })}
      </View>

      <View
        style={[
          styles.consentCard,
          {
            backgroundColor: legalAccepted ? theme.primarySoft : theme.surfaceElevated,
            borderColor: legalAccepted ? theme.primary : theme.border,
          },
        ]}
      >
        <Pressable
          onPress={onToggleLegal}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: legalAccepted }}
          accessibilityLabel="Akkoord met privacyverklaring en gebruikersvoorwaarden"
          style={styles.consentCheckRow}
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
            {legalAccepted && <Check size={14} color={theme.onPrimary} strokeWidth={2.6} />}
          </View>
          <Text style={[styles.consentText, { color: theme.textPrimary }]}>
            Ik ga akkoord met de privacyverklaring en gebruikersvoorwaarden.
          </Text>
        </Pressable>

        <View style={styles.consentLinksRow}>
          <Pressable
            onPress={onOpenPrivacy}
            accessibilityRole="link"
            hitSlop={6}
            style={styles.consentLinkBtn}
          >
            <Text style={[styles.consentLink, { color: theme.primaryText }]}>
              Privacyverklaring
            </Text>
          </Pressable>
          <Pressable
            onPress={onOpenTerms}
            accessibilityRole="link"
            hitSlop={6}
            style={styles.consentLinkBtn}
          >
            <Text style={[styles.consentLink, { color: theme.primaryText }]}>
              Gebruikersvoorwaarden
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  logo: {
    width: 72,
    height: 72,
    marginBottom: 8,
  },
  heroSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 44,
    lineHeight: 68,
    paddingHorizontal: 14,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  heroLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    marginTop: -2,
    marginBottom: 14,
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
    marginTop: 18,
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
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginTop: 14,
    gap: 10,
  },
  consentCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 32,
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
  consentLinksRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    paddingLeft: 34,
  },
  consentLinkBtn: {
    paddingVertical: 2,
  },
  consentLink: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    textDecorationLine: "underline",
  },
});
