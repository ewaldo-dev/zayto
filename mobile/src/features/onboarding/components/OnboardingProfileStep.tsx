import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Check, Cloud, CloudOff, GraduationCap, Volume2, VolumeX } from "lucide-react-native";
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
  autoPlay: boolean;
  cloudBackupEnabled?: boolean;
  onSelectProfile: (profile: LearnerProfile) => void;
  onToggleAutoPlay: () => void;
  onToggleCloudBackup?: () => void;
}

export function OnboardingProfileStep({
  theme,
  compact = false,
  profile,
  autoPlay,
  cloudBackupEnabled = true,
  onSelectProfile,
  onToggleAutoPlay,
  onToggleCloudBackup,
}: OnboardingProfileStepProps) {
  const showBackupToggle = Platform.OS !== "web" && Boolean(onToggleCloudBackup);
  const osBackupLabel = Platform.OS === "ios" ? "iCloud-back-up" : "Google-back-up";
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
        testID="onboarding-audio-toggle"
        onPress={onToggleAutoPlay}
        accessibilityRole="switch"
        accessibilityState={{ checked: autoPlay }}
        style={[
          styles.audioToggleRow,
          compact && styles.audioToggleRowCompact,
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

      {showBackupToggle ? (
        <Pressable
          testID="onboarding-backup-toggle"
          onPress={onToggleCloudBackup}
          accessibilityRole="switch"
          accessibilityState={{ checked: cloudBackupEnabled }}
          style={[
            styles.backupToggleRow,
            compact && styles.backupToggleRowCompact,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={[styles.audioIconCircle, { backgroundColor: theme.surfaceElevated }]}>
            {cloudBackupEnabled ? (
              <Cloud size={16} color={theme.oliveText} />
            ) : (
              <CloudOff size={16} color={theme.textSecondary} />
            )}
          </View>
          <View style={styles.choiceTextWrap}>
            <Text style={[styles.audioLabel, { color: theme.textPrimary }]}>
              Voortgang bewaren via back-up
            </Text>
            <Text style={[styles.audioSub, { color: theme.textSecondary }]}>
              {cloudBackupEnabled
                ? `Via je eigen ${osBackupLabel} (zonder account)`
                : "Uitgeschakeld. Voortgang blijft alleen op dit toestel."}
            </Text>
          </View>
        </Pressable>
      ) : null}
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
  audioToggleRowCompact: {
    paddingVertical: 9,
    marginTop: 10,
  },
  backupToggleRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 8,
  },
  backupToggleRowCompact: {
    paddingVertical: 9,
    marginTop: 6,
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
