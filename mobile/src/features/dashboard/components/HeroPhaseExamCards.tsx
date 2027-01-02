import React from "react";
import { useIsFocused } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Award, Lock } from "lucide-react-native";
import { GlassRim, LavaBackground, Pill } from "@suryoye-ui";
import { formatExamRequirementNl } from "../../../core/config/examLevelOptions";
import { PHASE_EXAM_QUESTION_COUNT } from "../../../engine/examEngine";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { LearningNextAction } from "../../../engine/learningProgress";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { SCRIPT_PHASE_EXAM_QUESTIONS } from "../../alphabet/engine/scriptExamEngine";
import { DashboardHeroActionHandlers, HeroCta, HeroSecondaryLessonLink } from "./HeroCardParts";
import { createHeroCardStyles, HERO_CARD_RADIUS } from "./heroCardStyles";
import { getScriptWording } from "../../../engine/scriptWording";

type ScriptPhaseExamAction = Extract<LearningNextAction, { kind: "script_phase_exam" }>;
type PhaseExamAction = Extract<LearningNextAction, { kind: "phase_exam" }>;

interface ScriptPhaseExamHeroCardProps extends DashboardHeroActionHandlers {
  action: ScriptPhaseExamAction;
}

export const ScriptPhaseExamHeroCard: React.FC<ScriptPhaseExamHeroCardProps> = ({
  action,
  onOpenExam,
}) => {
  const wording = getScriptWording();
  const theme = useSuryoyeTheme();
  const isFocused = useIsFocused();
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
      {isRem && (
        <>
          <LavaBackground radius={HERO_CARD_RADIUS} tone="terracotta" animated={isFocused} />
          <GlassRim radius={HERO_CARD_RADIUS} />
        </>
      )}
      <Pressable
        onPress={() => onOpenExam(action.examKey)}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            {isRem ? <Lock size={13} color={ink} /> : <Award size={13} color={ink} />}
            <Text style={[styles.heroKicker, { color: ink }]}>
              {isRem ? "HERKANSING VEREIST" : `${wording.examShortNl.toUpperCase()} KLAAR`}
            </Text>
          </View>
          {isRem && <Pill tone="solidTranslucent" size="xs" label="5 fouten" />}
        </View>

        <Text style={[styles.heroMainTitle, { color: ink }]}>{wording.examTitleNl}</Text>
        <Text style={[styles.heroSubText, { color: mutedInk }]}>
          {isRem
            ? `Oefen eerst je gemiste tekens om ${wording.examInSentenceNl} opnieuw te doen.`
            : wording.proveScriptNl}
        </Text>

        <View style={styles.heroFooter}>
          <Text style={[styles.heroHint, { color: mutedInk }]}>
            {isRem
              ? "Speel je toets weer vrij"
              : formatExamRequirementNl(examLevel, SCRIPT_PHASE_EXAM_QUESTIONS)}
          </Text>
          <HeroCta
            label={isRem ? "Fouten oefenen" : "Start toets"}
            cutout={isRem}
            fill={ctaBg}
            ink={ctaInk}
          />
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

        <View style={styles.heroFooter}>
          <Text style={[styles.heroHint, { color: theme.onSaffronMuted }]}>
            {action.needsRemediation
              ? "5 gerichte vragen"
              : formatExamRequirementNl(examLevel, PHASE_EXAM_QUESTION_COUNT)}
          </Text>
          <HeroCta
            label={action.needsRemediation ? "Oefen fouten" : "Start fasetoets"}
            fill={theme.onSaffron}
            ink={theme.onSaffronInk}
          />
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
