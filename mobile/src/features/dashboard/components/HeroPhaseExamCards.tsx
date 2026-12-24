import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Award, Lock } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { LearningNextAction } from "../../../engine/learningProgress";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { DashboardHeroActionHandlers, HeroSecondaryLessonLink } from "./HeroCardParts";
import { heroCardStyles } from "./heroCardStyles";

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
  const isRem = action.needsRemediation;
  const ink = isRem ? theme.onTerracotta : theme.onSaffron;
  const mutedInk = isRem ? theme.onTerracottaMuted : theme.onSaffronMuted;

  return (
    <View
      style={[
        heroCardStyles.heroCard,
        {
          backgroundColor: isRem ? theme.terracotta : theme.saffron,
          shadowColor: isRem ? theme.terracotta : theme.saffron,
        },
      ]}
    >
      <Pressable
        onPress={() => onOpenExam(action.examKey)}
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={heroCardStyles.heroTopRow}>
          <View style={heroCardStyles.kickerRow}>
            {isRem ? <Lock size={13} color={ink} /> : <Award size={13} color={ink} />}
            <Text style={[heroCardStyles.heroKicker, { color: ink }]}>
              {isRem ? "HERKANSING VEREIST" : "FASETOETS 1 KLAAR"}
            </Text>
          </View>
          <View
            style={[
              heroCardStyles.heroPill,
              { backgroundColor: isRem ? "rgba(255,255,255,0.22)" : "rgba(35,31,28,0.12)" },
            ]}
          >
            <Text style={[heroCardStyles.heroPillText, { color: ink }]}>
              {isRem ? "5 fouten" : "20 vragen"}
            </Text>
          </View>
        </View>

        <Text style={[heroCardStyles.heroMainTitle, { color: ink }]}>Fasetoets 1: Het schrift</Text>
        <Text style={[heroCardStyles.heroSubText, { color: mutedInk }]}>
          {isRem
            ? "Oefen eerst je gemiste tekens om Fasetoets 1 opnieuw te doen."
            : "Bewijs je schriftbeheersing op 4 pijlers en ontgrendel Deel 2."}
        </Text>

        <View style={heroCardStyles.heroFooterRow}>
          <Text style={[heroCardStyles.heroHint, { color: mutedInk }]}>
            Min. 80% totaal, 60% per pijler
          </Text>
          <View
            style={[
              heroCardStyles.heroCtaBtn,
              { backgroundColor: isRem ? theme.onTerracotta : theme.onSaffron },
            ]}
          >
            <Text
              style={[
                heroCardStyles.heroCtaText,
                // contrast-allow: white-pill
                { color: isRem ? theme.terracotta : theme.onPrimary },
              ]}
            >
              {isRem ? "Fouten oefenen" : "Start toets"}
            </Text>
            <ArrowRight
              size={15}
              // contrast-allow: white-pill
              color={isRem ? theme.terracotta : theme.onPrimary}
            />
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
  const displayPhaseNum = getDisplayPhaseNumber(action.phase.id);
  const targetRoute = action.needsRemediation
    ? () =>
        onOpenLesson(
          action.remediationTargetLessonId,
          `mode=remediation&examKey=${encodeURIComponent(action.examKey)}`
        )
    : () => onOpenExam(action.examKey);

  return (
    <View
      style={[
        heroCardStyles.heroCard,
        { backgroundColor: theme.saffron, shadowColor: theme.saffron },
      ]}
    >
      <Pressable onPress={targetRoute} style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}>
        <View style={heroCardStyles.heroTopRow}>
          <View style={heroCardStyles.kickerRow}>
            <Award size={14} color={theme.onSaffron} />
            <Text style={[heroCardStyles.heroKicker, { color: theme.onSaffronMuted }]}>
              {action.needsRemediation
                ? `FASETOETS ${displayPhaseNum}: FOUTEN OEFENEN`
                : `FASETOETS ${displayPhaseNum} KLAAR`}
            </Text>
          </View>
        </View>

        <Text style={[heroCardStyles.heroMainTitle, { color: theme.onSaffron }]}>
          Fase {displayPhaseNum}: {action.phase.title}
        </Text>
        <Text style={[heroCardStyles.heroSubText, { color: theme.onSaffronMuted }]}>
          {action.needsRemediation
            ? "Rond 5 fouten af om de fasetoets opnieuw vrij te spelen."
            : action.phase.promise}
        </Text>

        <View style={heroCardStyles.heroFooterRow}>
          <Text style={[heroCardStyles.heroHint, { color: theme.onSaffronMuted }]}>
            {action.needsRemediation ? "5 gerichte vragen" : "20 vragen (min. 80%)"}
          </Text>
          <View style={[heroCardStyles.heroCtaBtn, { backgroundColor: theme.onSaffron }]}>
            <Text style={[heroCardStyles.heroCtaText, { color: theme.onPrimary }]}>
              {action.needsRemediation ? "Oefen fouten" : "Start fasetoets"}
            </Text>
            <ArrowRight size={15} color={theme.onPrimary} />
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
