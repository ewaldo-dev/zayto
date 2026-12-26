import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, GraduationCap, Volume2, VolumeX } from "lucide-react-native";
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
  profile: LearnerProfile;
  autoPlay: boolean;
  onSelectProfile: (profile: LearnerProfile) => void;
  onToggleAutoPlay: () => void;
}

export function OnboardingProfileStep({
  theme,
  profile,
  autoPlay,
  onSelectProfile,
  onToggleAutoPlay,
}: OnboardingProfileStepProps) {
  return (
    <View style={styles.stepWrap}>
      <View style={[styles.iconBadge, { backgroundColor: theme.goldSoft }]}>
        <GraduationCap size={26} color={theme.saffronText} />
      </View>
      <Text style={[styles.kicker, { color: theme.primaryText }]}>JOUW STARTPUNT</Text>
      <Text style={[styles.title, { color: theme.textPrimary }]}>
        Hoe bekend ben je met Surayt?
      </Text>

      <View style={styles.cardList}>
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
                {
                  backgroundColor: selected ? theme.primarySoft : theme.surfaceElevated,
                  borderColor: selected ? theme.primary : theme.border,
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
                    borderColor: selected ? theme.primary : theme.border,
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

      <Pressable
        onPress={onToggleAutoPlay}
        accessibilityRole="switch"
        accessibilityState={{ checked: autoPlay }}
        style={[
          styles.audioToggleRow,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <View style={[styles.audioIconCircle, { backgroundColor: theme.surfaceElevated }]}>
          {autoPlay ? (
            <Volume2 size={16} color={theme.primaryText} />
          ) : (
            <VolumeX size={16} color={theme.textSecondary} />
          )}
        </View>
        <View style={styles.choiceTextWrap}>
          <Text style={[styles.audioLabel, { color: theme.textPrimary }]}>
            {autoPlay ? "Geluid speelt automatisch af" : "Geluid alleen als ik tik"}
          </Text>
          <Text style={[styles.audioSub, { color: theme.textSecondary }]}>Tik om te wisselen</Text>
        </View>
      </Pressable>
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
  cardList: { width: "100%", gap: 10, marginTop: 8 },
  choiceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
  },
  choiceTextWrap: { flex: 1 },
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
  audioToggleRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 14,
  },
  audioIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  audioLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  audioSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11, marginTop: 1 },
});
