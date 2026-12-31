import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ClipboardCheck, Volume2, VolumeX } from "lucide-react-native";
import { SettingsActionRow, SettingsRowGroup, SettingsToggleRow, SurfaceCard } from "@suryoye-ui";
import { DailyGoalPicker } from "../../../components/shell/DailyGoalPicker";
import { ExamLevelSheet } from "../../../components/shell/ExamLevelSheet";
import {
  EXAM_LEVEL_TITLE_NL,
  type ExamLevel,
  getExamLevelSummaryNl,
} from "../../../core/config/examLevelOptions";
import { LearnerProfile } from "../../../core/db/repositories";
import type { DailyGoal } from "../../../core/preferences/userPreferencesModel";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

const PROFILE_SUBTITLES: Record<LearnerProfile, string> = {
  beginner: "Je begint bij de basis van het Serto-schrift.",
  heritage: "Je koppelt bekende klanken direct aan het Serto-schrift.",
  reader: "We starten met Fasetoets 1 om je startpunt te bepalen.",
};

interface OnboardingReadyStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  profile: LearnerProfile;
  autoPlay: boolean;
  onAutoPlayChange: (nextValue: boolean) => void;
  dailyGoal: DailyGoal;
  onDailyGoalChange: (goal: DailyGoal) => void;
  examLevel: ExamLevel;
  onExamLevelChange: (level: ExamLevel) => void;
}

export function OnboardingReadyStep({
  theme,
  compact = false,
  profile,
  autoPlay,
  onAutoPlayChange,
  dailyGoal,
  onDailyGoalChange,
  examLevel,
  onExamLevelChange,
}: OnboardingReadyStepProps) {
  const titleText = profile === "reader" ? "Klaar voor Fasetoets 1" : "Klaar voor je eerste les";
  const subtitleText = PROFILE_SUBTITLES[profile];
  const [isExamLevelOpen, setIsExamLevelOpen] = useState(false);
  const AudioIcon = autoPlay ? Volume2 : VolumeX;

  return (
    <View style={styles.stepWrap} testID="onboarding-ready-step">
      <Text style={[styles.title, compact && styles.titleCompact, { color: theme.textPrimary }]}>
        {titleText}
      </Text>
      <Text
        style={[styles.subtitle, compact && styles.subtitleCompact, { color: theme.textSecondary }]}
      >
        {subtitleText}
      </Text>

      <Text
        accessibilityRole="header"
        style={[
          styles.goalHeading,
          compact && styles.goalHeadingCompact,
          { color: theme.textPrimary },
        ]}
      >
        Kies je dagdoel
      </Text>
      <Text style={[styles.goalHint, { color: theme.textSecondary }]}>
        Met goede antwoorden verdien je XP. Je past dit later aan in Instellingen.
      </Text>
      <DailyGoalPicker value={dailyGoal} onChange={onDailyGoalChange} />

      <SurfaceCard
        tone="elevated"
        padding="none"
        testID="onboarding-ready-prefs-card"
        style={[styles.prefsCard, compact && styles.prefsCardCompact]}
      >
        <SettingsRowGroup>
          <SettingsToggleRow
            testID="onboarding-audio-toggle"
            icon={<AudioIcon size={18} color={theme.textSecondary} />}
            label="Uitspraak automatisch"
            sublabel={autoPlay ? "Spreekt woorden direct uit" : "Alleen afspelen wanneer je tikt"}
            value={autoPlay}
            onValueChange={onAutoPlayChange}
          />
          <SettingsActionRow
            icon={<ClipboardCheck size={18} color={theme.textSecondary} />}
            label={EXAM_LEVEL_TITLE_NL}
            sublabel={getExamLevelSummaryNl(examLevel)}
            onPress={() => setIsExamLevelOpen(true)}
          />
        </SettingsRowGroup>
      </SurfaceCard>
      <ExamLevelSheet
        visible={isExamLevelOpen}
        value={examLevel}
        onSelect={(level) => {
          onExamLevelChange(level);
          setIsExamLevelOpen(false);
        }}
        onClose={() => setIsExamLevelOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  // No `lineHeight` on headings: Android enlarges it less than the font, which cuts off the g and j.
  title: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 23,
    textAlign: "center",
    marginBottom: 8,
  },
  titleCompact: {
    fontSize: 20,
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
  goalHeading: {
    width: "100%",
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    marginTop: 20,
    marginBottom: 2,
  },
  goalHeadingCompact: { marginTop: 12 },
  goalHint: {
    width: "100%",
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 8,
  },
  prefsCard: {
    width: "100%",
    marginTop: 20,
  },
  prefsCardCompact: {
    marginTop: 12,
  },
});
