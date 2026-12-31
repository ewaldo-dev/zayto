import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowLeft, ArrowRight } from "lucide-react-native";
import { BottomDock, SuryoyeButton } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { AnswerVerdict } from "../../quiz/components/AnswerVerdict";

export interface ScriptLessonBottomDockProps {
  kind: "intro" | "quiz";
  canGoBackIntro: boolean;
  introCtaLabel: string;
  introCtaIsJoiningStep: boolean;
  selectedId: string | null;
  correctOptionId?: string;
  /** Only what the prompt and the options do not show; appears after a wrong answer. */
  explanationNl?: string;
  isLastStep: boolean;
  onStepBack: () => void;
  onAdvance: () => void;
}

/**
 * Fixed bottom action dock for script lessons (ADR-019 compliant).
 * Uses `SuryoyeButton` for both "Vorige" (`haptic="none"`) and primary actions,
 * wrapping cleanly on 320dp screens and large font scales without clipping.
 */
export const ScriptLessonBottomDock: React.FC<ScriptLessonBottomDockProps> = ({
  kind,
  canGoBackIntro,
  introCtaLabel,
  introCtaIsJoiningStep,
  selectedId,
  correctOptionId,
  explanationNl,
  isLastStep,
  onStepBack,
  onAdvance,
}) => {
  const theme = useSuryoyeTheme();
  const isCorrectAnswer = selectedId === correctOptionId;

  return (
    <BottomDock>
      {kind === "intro" ? (
        <View style={styles.introDockRow}>
          {canGoBackIntro && (
            <SuryoyeButton
              label="Vorige"
              variant="secondary"
              size="sm"
              haptic="none"
              icon={ArrowLeft}
              onPress={onStepBack}
              style={styles.backStepBtn}
            />
          )}
          <SuryoyeButton
            label={introCtaLabel}
            onPress={onAdvance}
            variant="primary"
            trailingIcon={!introCtaIsJoiningStep ? ArrowRight : undefined}
            style={styles.dockPrimaryFlex}
          />
        </View>
      ) : selectedId !== null ? (
        <View style={styles.feedbackDock}>
          <AnswerVerdict
            isCorrect={isCorrectAnswer}
            detail={
              !isCorrectAnswer && explanationNl
                ? { latin: explanationNl, mode: "latin_only" }
                : null
            }
          />
          <SuryoyeButton
            label={isLastStep ? "Bekijk resultaat" : "Volgende"}
            onPress={onAdvance}
            variant={isCorrectAnswer ? "growth" : "primary"}
            trailingIcon={ArrowRight}
            style={styles.dockPrimaryBtn}
          />
        </View>
      ) : (
        <View style={styles.dockHintWrap}>
          <Text style={[styles.dockHintText, { color: theme.textMuted }]}>
            Kies het juiste antwoord
          </Text>
        </View>
      )}
    </BottomDock>
  );
};

const styles = StyleSheet.create({
  introDockRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  backStepBtn: {
    paddingHorizontal: 14,
    flexShrink: 0,
  },
  dockPrimaryFlex: {
    flex: 1,
    minWidth: 160,
  },
  dockPrimaryBtn: {
    width: "100%",
  },
  feedbackDock: {
    gap: 10,
  },
  dockHintWrap: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  dockHintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
});
