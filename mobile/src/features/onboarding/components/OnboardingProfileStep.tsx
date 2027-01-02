import { Platform, StyleSheet, Text, View } from "react-native";
import { SheetOptionRow, StartPointIcon } from "@suryoye-ui";
import { LearnerProfile } from "../../../core/db/repositories";
import { SuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { RESTORE_ISSUE_HINT_NL } from "../../backup/model/backupCopy";
import { OnboardingStepIntro } from "./OnboardingStepIntro";
import { getScriptWording } from "../../../engine/scriptWording";

/** `returning` is a way into the course, not a level, so it is never stored as a profile. */
export type StartPoint = LearnerProfile | "returning";

interface StartPointOption {
  id: StartPoint;
  titleNl: string;
  subtitleNl: string;
}

const buildStartPoints = (): StartPointOption[] => [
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
    subtitleNl: `Doe ${getScriptWording().examInSentenceNl} en sla het schrift over.`,
  },
  {
    id: "returning",
    titleNl: "Ik ben een terugkerende leerling",
    subtitleNl: "Zet je opgeslagen voortgang terug.",
  },
];

interface OnboardingProfileStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  startPoint: StartPoint;
  /** The automatic copy could not be restored, so choosing a new start needs a reminder. */
  hasRestoreIssue: boolean;
  onSelect: (startPoint: StartPoint) => void;
}

export function OnboardingProfileStep({
  theme,
  compact = false,
  startPoint,
  hasRestoreIssue,
  onSelect,
}: OnboardingProfileStepProps) {
  const startPoints = buildStartPoints();
  const options =
    Platform.OS === "web" ? startPoints.filter(({ id }) => id !== "returning") : startPoints;

  return (
    <View style={styles.stepWrap} testID="onboarding-profile-step">
      <OnboardingStepIntro
        theme={theme}
        compact={compact}
        title="Hoe bekend ben je met Surayt?"
        subtitle="Zo begin je op de juiste plek."
      />
      <View accessibilityRole="radiogroup" style={styles.options}>
        {options.map(({ id, titleNl, subtitleNl }) => (
          <SheetOptionRow
            key={id}
            icon={<StartPointIcon kind={id} selected={startPoint === id} />}
            title={titleNl}
            subtitle={subtitleNl}
            selected={startPoint === id}
            accessibilityRole="radio"
            haptic={false}
            onPress={() => onSelect(id)}
          />
        ))}
      </View>
      {hasRestoreIssue && startPoint !== "returning" ? (
        <Text style={[styles.hint, { color: theme.textSecondary }]}>{RESTORE_ISSUE_HINT_NL}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  options: { width: "100%", gap: 8 },
  hint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 12,
  },
});
