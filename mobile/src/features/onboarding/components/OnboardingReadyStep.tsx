import { StyleSheet, Text, View } from "react-native";
import { Leaf, Volume2, VolumeX } from "lucide-react-native";
import { SettingsToggleRow, SurfaceCard } from "@suryoye-ui";
import { LearnerProfile } from "../../../core/db/repositories";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

const PROFILE_SUBTITLES: Record<LearnerProfile, string> = {
  beginner:
    "Je begint bij de basis van het Serto-schrift. Je voorkeur hieronder pas je later altijd aan in instellingen.",
  heritage:
    "Je koppelt bekende klanken direct aan het Serto-schrift. Je voorkeur hieronder pas je later altijd aan in instellingen.",
  reader:
    "We starten met een korte leestest om je startpunt te bepalen. Je voorkeur hieronder pas je later altijd aan in instellingen.",
};

interface OnboardingReadyStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  profile: LearnerProfile;
  autoPlay: boolean;
  onAutoPlayChange: (nextValue: boolean) => void;
}

export function OnboardingReadyStep({
  theme,
  compact = false,
  profile,
  autoPlay,
  onAutoPlayChange,
}: OnboardingReadyStepProps) {
  const titleText = profile === "reader" ? "Klaar voor je leestest" : "Klaar voor je eerste les";
  const subtitleText = PROFILE_SUBTITLES[profile];
  const AudioIcon = autoPlay ? Volume2 : VolumeX;

  return (
    <View style={styles.stepWrap} testID="onboarding-ready-step">
      <View
        style={[
          styles.iconBadge,
          compact && styles.iconBadgeCompact,
          { backgroundColor: theme.oliveSoft },
        ]}
      >
        <Leaf size={compact ? 22 : 26} color={theme.oliveText} />
      </View>

      <Text style={[styles.kicker, { color: theme.primaryText }]}>JE BENT ER BIJNA</Text>
      <Text style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}>
        {titleText}
      </Text>
      <Text
        style={[styles.subtitle, compact && styles.subtitleCompact, { color: theme.textSecondary }]}
      >
        {subtitleText}
      </Text>

      <SurfaceCard
        tone="elevated"
        padding="none"
        testID="onboarding-ready-prefs-card"
        style={[styles.prefsCard, compact && styles.prefsCardCompact]}
      >
        <SettingsToggleRow
          testID="onboarding-audio-toggle"
          icon={<AudioIcon size={18} color={theme.textSecondary} />}
          label="Geluid automatisch"
          sublabel={autoPlay ? "Spreekt woorden direct uit" : "Alleen afspelen wanneer je tikt"}
          value={autoPlay}
          onValueChange={onAutoPlayChange}
        />
      </SurfaceCard>
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  iconBadgeCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginBottom: 8,
  },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 23,
    lineHeight: 30,
    textAlign: "center",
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
    maxWidth: 330,
  },
  subtitleCompact: {
    fontSize: 13,
    lineHeight: 19,
  },
  prefsCard: {
    width: "100%",
    marginTop: 20,
  },
  prefsCardCompact: {
    marginTop: 12,
  },
});
