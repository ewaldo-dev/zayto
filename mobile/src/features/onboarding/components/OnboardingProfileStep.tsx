import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, GraduationCap } from "lucide-react-native";
import { LearnerProfile } from "../../../core/db/repositories";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ProfileOption {
  id: LearnerProfile;
  titleNl: string;
  subtitleNl: string;
}

const PROFILE_OPTIONS: ProfileOption[] = [
  {
    id: "beginner",
    titleNl: "Ik ben helemaal nieuw",
    subtitleNl: "Begin direct met je eerste letters, stap voor stap.",
  },
  {
    id: "heritage",
    titleNl: "Ik spreek of versta al Surayt",
    subtitleNl: "Koppel bekende klanken aan het Serto-schrift.",
  },
  {
    id: "reader",
    titleNl: "Ik kan Serto al lezen",
    subtitleNl: "Doe een korte leestest en sla het schrift over.",
  },
];

interface OnboardingProfileStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  profile: LearnerProfile;
  onSelectProfile: (profile: LearnerProfile) => void;
}

export function OnboardingProfileStep({
  theme,
  compact = false,
  profile,
  onSelectProfile,
}: OnboardingProfileStepProps) {
  return (
    <View style={styles.stepWrap} testID="onboarding-profile-step">
      <View
        style={[
          styles.iconBadge,
          compact && styles.iconBadgeCompact,
          { backgroundColor: theme.goldSoft },
        ]}
      >
        <GraduationCap size={compact ? 22 : 26} color={theme.saffronText} />
      </View>
      <Text style={[styles.kicker, { color: theme.primaryText }]}>JOUW STARTPUNT</Text>
      <Text style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}>
        Hoe bekend ben je met Surayt?
      </Text>

      <View style={[styles.cardList, compact && styles.cardListCompact]}>
        {PROFILE_OPTIONS.map((opt) => {
          const selected = profile === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => onSelectProfile(opt.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.choiceCard,
                compact && styles.choiceCardCompact,
                {
                  backgroundColor: selected ? theme.primarySoft : theme.surfaceElevated,
                  borderColor: selected ? theme.primaryIndicator : theme.border,
                },
              ]}
            >
              <View style={styles.choiceTextWrap}>
                <Text style={[styles.infoTitle, { color: theme.textPrimary }]}>{opt.titleNl}</Text>
                <Text style={[styles.infoDesc, { color: theme.textSecondary }]}>
                  {opt.subtitleNl}
                </Text>
              </View>
              <View
                style={[
                  styles.radioCircle,
                  {
                    borderColor: selected ? theme.primaryIndicator : theme.textMuted,
                    backgroundColor: selected ? theme.primary : "transparent",
                  },
                ]}
              >
                {selected && <Check size={14} color={theme.onPrimary} />}
              </View>
            </Pressable>
          );
        })}
      </View>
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
    marginBottom: 10,
  },
  titleCompact: {
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 6,
  },
  cardList: { width: "100%", gap: 10, marginTop: 8 },
  cardListCompact: { gap: 8, marginTop: 4 },
  choiceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
  },
  choiceCardCompact: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  choiceTextWrap: { flex: 1, minWidth: 0 },
  infoTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, marginBottom: 2 },
  infoDesc: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17 },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
