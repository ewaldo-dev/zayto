import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Award, Lock } from "lucide-react-native";
import { formatRequiredCorrectNl } from "../../../core/config/examLevelOptions";
import { PHASE_EXAM_QUESTION_COUNT } from "../../../engine/examEngine";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { LearningNextAction } from "../../../engine/learningProgress";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { SCRIPT_PHASE_EXAM_QUESTIONS } from "../../alphabet/engine/scriptExamEngine";
import { DashboardHeroActionHandlers, HeroSecondaryLessonLink } from "./HeroCardParts";
import { createHeroCardStyles } from "./heroCardStyles";

type ScriptPhaseExamAction = Extract<LearningNextAction, { kind: "script_phase_exam" }>;
type PhaseExamAction = Extract<LearningNextAction, { kind: "phase_exam" }>;

interface ScriptPhaseExamHeroCardProps extends DashboardHeroActionHandlers {
  action: ScriptPhaseExamAction;
}

export const ScriptPhaseExamHeroCard: React.FC<ScriptPhaseExamHeroCardProps> = ({
  action,
  onOpenExam,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const examLevel = useAppStore((s) => s.examLevel);
  const isRem = action.needsRemediation;
  const ink = isRem ? theme.onTerracotta : theme.onSaffron;
  const mutedInk = isRem ? theme.onTerracottaMuted : theme.onSaffronMuted;
  const ctaBg = isRem ? theme.onTerracotta : theme.onSaffron;
  const ctaInk = isRem ? theme.terracotta : theme.onSaffronInk;

  return (
    <View
      style={[
        styles.heroCard,
        {
          backgroundColor: isRem ? theme.terracotta : theme.saffron,
          shadowColor: isRem ? theme.terracotta : theme.saffron,
        },
      ]}
    >
      <Pressable
        onPress={() => onOpenExam(action.examKey)}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            {isRem ? <Lock size={13} color={ink} /> : <Award size={13} color={ink} />}
            <Text style={[styles.heroKicker, { color: ink }]}>
              {isRem ? "HERKANSING VEREIST" : "FASETOETS 1 KLAAR"}
            </Text>
          </View>
          {isRem && (
            <View style={styles.heroPill}>
              <Text style={[styles.heroPillText, { color: ink }]}>5 fouten</Text>
            </View>
          )}
        </View>

        <Text style={[styles.heroMainTitle, { color: ink }]}>Fasetoets 1: Het schrift</Text>
        <Text style={[styles.heroSubText, { color: mutedInk }]}>
          {isRem
            ? "Oefen eerst je gemiste tekens om Fasetoets 1 opnieuw te doen."
            : "Bewijs je schriftbeheersing op 4 pijlers en ontgrendel Deel 2."}
        </Text>

        <View style={styles.heroFooterRow}>
          <Text style={[styles.heroHint, { color: mutedInk }]}>
            {isRem
              ? "Speel je toets weer vrij"
              : `${formatRequiredCorrectNl(examLevel, SCRIPT_PHASE_EXAM_QUESTIONS)} nodig`}
          </Text>
          <View style={[styles.heroCtaBtn, { backgroundColor: ctaBg }]}>
            <Text style={[styles.heroCtaText, { color: ctaInk }]}>
              {isRem ? "Fouten oefenen" : "Start toets"}
            </Text>
            <ArrowRight size={15} color={ctaInk} />
          </View>
        </View>
      </Pressable>
    </View>
  );
};

interface PhaseExamHeroCardProps extends DashboardHeroActionHandlers {
  action: PhaseExamAction;
}

export const PhaseExamHeroCard: React.FC<PhaseExamHeroCardProps> = ({
  action,
  onOpenExam,
  onOpenLesson,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const examLevel = useAppStore((s) => s.examLevel);
  const displayPhaseNum = getDisplayPhaseNumber(action.phase.id);
  const targetRoute = action.needsRemediation
    ? () =>
        onOpenLesson(action.remediationTargetLessonId, {
          mode: "remediation",
          examKey: action.examKey,
        })
    : () => onOpenExam(action.examKey);

  return (
    <View style={[styles.heroCard, { backgroundColor: theme.saffron, shadowColor: theme.saffron }]}>
      <Pressable
        onPress={targetRoute}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            <Award size={14} color={theme.onSaffron} />
            <Text style={[styles.heroKicker, { color: theme.onSaffronMuted }]}>
              {action.needsRemediation
                ? `FASETOETS ${displayPhaseNum}: FOUTEN OEFENEN`
                : `FASETOETS ${displayPhaseNum} KLAAR`}
            </Text>
          </View>
        </View>

        <Text style={[styles.heroMainTitle, { color: theme.onSaffron }]}>
          Fase {displayPhaseNum}: {action.phase.title}
        </Text>
        <Text style={[styles.heroSubText, { color: theme.onSaffronMuted }]}>
          {action.needsRemediation
            ? "Rond 5 fouten af om de fasetoets opnieuw vrij te spelen."
            : action.phase.promise}
        </Text>

        <View style={styles.heroFooterRow}>
          <Text style={[styles.heroHint, { color: theme.onSaffronMuted }]}>
            {action.needsRemediation
              ? "5 gerichte vragen"
              : `${formatRequiredCorrectNl(examLevel, PHASE_EXAM_QUESTION_COUNT)} nodig`}
          </Text>
          <View style={[styles.heroCtaBtn, { backgroundColor: theme.onSaffron }]}>
            <Text style={[styles.heroCtaText, { color: theme.onSaffronInk }]}>
              {action.needsRemediation ? "Oefen fouten" : "Start fasetoets"}
            </Text>
            <ArrowRight size={15} color={theme.onSaffronInk} />
          </View>
        </View>
      </Pressable>

      <HeroSecondaryLessonLink
        lesson={action.secondaryLesson}
        darkInk
        onOpenLesson={onOpenLesson}
      />
    </View>
  );
};
