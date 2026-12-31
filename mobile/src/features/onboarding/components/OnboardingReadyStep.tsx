import { StyleSheet, Text, View } from "react-native";
import { LearnerProfile } from "../../../core/db/repositories";
import { SuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SERTO_LINE_HEIGHT_SCALE, SURAYT_FONTS } from "../../../theme/typography";
import { SCRIPT_LESSONS } from "../../alphabet/engine/scriptCurriculum";
import { OnboardingStepIntro } from "./OnboardingStepIntro";

const LETTER_SIZE = 40;
const FIRST_LESSON = SCRIPT_LESSONS[0];
const LETTERS = FIRST_LESSON.sertoPreview.split(" ");

interface OnboardingReadyStepProps {
  theme: SuryoyeTheme;
  compact?: boolean;
  profile: LearnerProfile;
}

/** Calm last step that shows what the first lesson holds and asks nothing. */
export function OnboardingReadyStep({ theme, compact = false, profile }: OnboardingReadyStepProps) {
  return (
    <View style={styles.stepWrap} testID="onboarding-ready-step">
      <OnboardingStepIntro
        theme={theme}
        compact={compact}
        title="Klaar voor je eerste les"
        subtitle={
          profile === "heritage"
            ? "Je koppelt bekende klanken direct aan het Serto-schrift."
            : "Je begint bij de basis van het Serto-schrift."
        }
      />
      {/* Separate texts, so the letters never join; the line below says what they are. */}
      <View
        testID="onboarding-letters"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.letters}
      >
        {LETTERS.map((letter) => (
          <Text
            key={letter}
            testID="onboarding-letter"
            style={[styles.letter, { color: theme.primaryText }]}
          >
            {padSertoText(letter)}
          </Text>
        ))}
      </View>
      <Text style={[styles.lessonTitle, { color: theme.textPrimary }]}>
        {FIRST_LESSON.dashboardTitleNl}
      </Text>
      <Text style={[styles.duration, { color: theme.textSecondary }]}>
        {`Ongeveer ${FIRST_LESSON.estimatedMinutes} minuten`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stepWrap: { alignItems: "center", width: "100%" },
  letters: {
    width: "100%",
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    justifyContent: "center",
    marginBottom: 12,
  },
  letter: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: LETTER_SIZE,
    lineHeight: Math.round(LETTER_SIZE * SERTO_LINE_HEIGHT_SCALE),
    writingDirection: "rtl",
    includeFontPadding: true,
    paddingHorizontal: 5,
  },
  lessonTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, textAlign: "center" },
  duration: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 2,
  },
});
