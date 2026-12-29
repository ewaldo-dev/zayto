import { Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Cloud, Leaf, Volume2, VolumeX } from "lucide-react-native";
import { SurfaceCard } from "@suryoye-ui";
import { LearnerProfile } from "../../../core/db/repositories";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

const ROW_PADDING_H = 16;
const ICON_SLOT_WIDTH = 28;
const ROW_GAP = 12;
const DIVIDER_INSET = ROW_PADDING_H + ICON_SLOT_WIDTH + ROW_GAP;

const PROFILE_SUBTITLES: Record<LearnerProfile, string> = {
  beginner:
    "Je begint bij de basis van het Serto-schrift. Je voorkeuren hieronder pas je later altijd aan in instellingen.",
  heritage:
    "Je koppelt bekende klanken direct aan het Serto-schrift. Je voorkeuren hieronder pas je later altijd aan in instellingen.",
  reader:
    "We starten met een korte leestest om je startpunt te bepalen. Je voorkeuren hieronder pas je later altijd aan in instellingen.",
};

interface OnboardingReadyStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  profile: LearnerProfile;
  autoPlay: boolean;
  cloudBackupEnabled: boolean;
  onToggleAutoPlay: () => void;
  onToggleCloudBackup: () => void;
}

export function OnboardingReadyStep({
  theme,
  compact = false,
  profile,
  autoPlay,
  cloudBackupEnabled,
  onToggleAutoPlay,
  onToggleCloudBackup,
}: OnboardingReadyStepProps) {
  const showBackupToggle = Platform.OS !== "web";
  const isWeb = Platform.OS === "web";
  const osBackupLabel = Platform.OS === "ios" ? "iCloud-back-up" : "Google-back-up";
  const titleText = profile === "reader" ? "Klaar voor je leestest" : "Klaar voor je eerste les";
  const subtitleText = PROFILE_SUBTITLES[profile];
  const audioSublabel = autoPlay
    ? "Spreekt woorden direct uit"
    : "Alleen afspelen wanneer je tikt";
  const backupSublabel = cloudBackupEnabled
    ? `Via je eigen ${osBackupLabel}`
    : "Uitgeschakeld, blijft alleen op dit toestel";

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
        <Pressable
          testID="onboarding-audio-toggle"
          onPress={onToggleAutoPlay}
          accessibilityRole="switch"
          accessibilityLabel="Geluid automatisch"
          accessibilityHint={audioSublabel}
          accessibilityState={{ checked: autoPlay }}
          style={({ pressed }) => [
            styles.prefRow,
            compact && styles.prefRowCompact,
            pressed ? { backgroundColor: theme.surface } : undefined,
          ]}
        >
          <View style={styles.iconSlot}>
            {autoPlay ? (
              <Volume2 size={18} color={theme.textSecondary} />
            ) : (
              <VolumeX size={18} color={theme.textSecondary} />
            )}
          </View>
          <View style={styles.textCol}>
            <Text style={[styles.prefLabel, { color: theme.textPrimary }]}>Geluid automatisch</Text>
            <Text style={[styles.prefSub, { color: theme.textSecondary }]}>{audioSublabel}</Text>
          </View>
          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden={true}
          >
            <Switch
              testID="onboarding-audio-switch"
              value={autoPlay}
              onValueChange={isWeb ? onToggleAutoPlay : undefined}
              focusable={isWeb ? false : undefined}
              trackColor={{ false: theme.switchTrackOff, true: theme.primary }}
              thumbColor={theme.onPrimary}
            />
          </View>
        </Pressable>

        {showBackupToggle ? (
          <>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <Pressable
              testID="onboarding-backup-toggle"
              onPress={onToggleCloudBackup}
              accessibilityRole="switch"
              accessibilityLabel="Back-up van voortgang"
              accessibilityHint={backupSublabel}
              accessibilityState={{ checked: cloudBackupEnabled }}
              style={({ pressed }) => [
                styles.prefRow,
                compact && styles.prefRowCompact,
                pressed ? { backgroundColor: theme.surface } : undefined,
              ]}
            >
              <View style={styles.iconSlot}>
                <Cloud size={18} color={theme.textSecondary} />
              </View>
              <View style={styles.textCol}>
                <Text style={[styles.prefLabel, { color: theme.textPrimary }]}>
                  Back-up van voortgang
                </Text>
                <Text style={[styles.prefSub, { color: theme.textSecondary }]}>
                  {backupSublabel}
                </Text>
              </View>
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden={true}
              >
                <Switch
                  testID="onboarding-backup-switch"
                  value={cloudBackupEnabled}
                  trackColor={{ false: theme.switchTrackOff, true: theme.primary }}
                  thumbColor={theme.onPrimary}
                />
              </View>
            </Pressable>
          </>
        ) : null}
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
  prefRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: ROW_PADDING_H,
    paddingVertical: 12,
    gap: ROW_GAP,
  },
  prefRowCompact: {
    paddingVertical: 10,
  },
  iconSlot: {
    width: ICON_SLOT_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  prefLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    lineHeight: 20,
  },
  prefSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  divider: {
    height: 1,
    marginLeft: DIVIDER_INSET,
  },
});
