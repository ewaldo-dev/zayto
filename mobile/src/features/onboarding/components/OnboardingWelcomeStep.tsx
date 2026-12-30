import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { SuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";

interface OnboardingWelcomeStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  legalAccepted: boolean;
  onToggleLegal: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

export function OnboardingWelcomeStep({
  theme,
  compact = false,
  legalAccepted,
  onToggleLegal,
  onOpenPrivacy,
  onOpenTerms,
}: OnboardingWelcomeStepProps) {
  return (
    <View style={styles.stepWrap} testID="onboarding-welcome-step">
      <Image
        source={require("../../../../assets/images/splash-icon.png")}
        style={[styles.logo, compact && styles.logoCompact]}
        resizeMode="contain"
        accessibilityLabel="Zayto logo"
      />

      <Text
        style={[styles.heroSerto, compact && styles.heroSertoCompact, { color: theme.textPrimary }]}
      >
        {padSertoText("ܫܠܳܡܐ")}
      </Text>
      <Text
        style={[styles.heroLatin, compact && styles.heroLatinCompact, { color: theme.primaryText }]}
      >
        Šlomo (Hallo)
      </Text>

      <Text style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}>
        Leer stap voor stap Surayt lezen
      </Text>
      <Text
        style={[styles.subtitle, compact && styles.subtitleCompact, { color: theme.textSecondary }]}
      >
        Je begint met kleine rondes van 2 tot 3 letters, helemaal op jouw eigen tempo.
      </Text>

      <View style={[styles.consentBlock, compact && styles.consentBlockCompact]}>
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
          <Pressable onPress={onOpenPrivacy} accessibilityRole="link" style={styles.consentLinkBtn}>
            <Text style={[styles.consentLink, { color: theme.primaryText }]}>
              Privacyverklaring
            </Text>
          </Pressable>
          <Pressable onPress={onOpenTerms} accessibilityRole="link" style={styles.consentLinkBtn}>
            <Text style={[styles.consentLink, { color: theme.primaryText }]}>
              Gebruikersvoorwaarden
            </Text>
          </Pressable>
        </View>
      </View>

      <Text
        testID="onboarding-source-credit"
        style={[
          styles.sourceCredit,
          compact && styles.sourceCreditCompact,
          { color: theme.textMuted },
        ]}
      >
        Met dank aan <Text style={styles.sourceCreditName}>Šlomo Surayt</Text> en Prof. Dr. Shabo
        Talay. Een belangrijk deel van het lesmateriaal en de audio komt uit hun cursus.
      </Text>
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
  logoCompact: {
    width: 48,
    height: 48,
    marginBottom: 4,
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
  heroSertoCompact: {
    fontSize: 34,
    lineHeight: 53,
  },
  heroLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    marginTop: -2,
    marginBottom: 14,
  },
  heroLatinCompact: {
    marginBottom: 8,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    lineHeight: 29,
    textAlign: "center",
    maxWidth: 260,
    alignSelf: "center",
    marginBottom: 8,
  },
  titleCompact: {
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 320,
  },
  subtitleCompact: {
    fontSize: 13,
    lineHeight: 19,
  },
  consentBlock: {
    width: "100%",
    marginTop: 36,
    gap: 4,
  },
  consentBlockCompact: {
    marginTop: 24,
    gap: 2,
  },
  consentCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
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
    columnGap: 16,
    paddingLeft: 34,
  },
  consentLinkBtn: {
    minHeight: 44,
    justifyContent: "center",
  },
  consentLink: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textDecorationLine: "underline",
  },
  sourceCredit: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    maxWidth: 320,
    marginTop: 24,
  },
  sourceCreditCompact: {
    marginTop: 12,
  },
  sourceCreditName: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
});
