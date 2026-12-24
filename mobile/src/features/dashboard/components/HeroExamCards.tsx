import React from "react";
import { Pressable, Text, View } from "react-native";
import { AlertTriangle, ArrowRight, Clock } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { LearningNextAction } from "../../../engine/learningProgress";
import { DashboardHeroActionHandlers, formatHeroRemaining } from "./HeroCardParts";
import { heroCardStyles } from "./heroCardStyles";

type ResumeExamAction = Extract<LearningNextAction, { kind: "resume_exam" }>;
type ExpiredExamAction = Extract<LearningNextAction, { kind: "expired_exam" }>;

interface ResumeExamHeroCardProps extends DashboardHeroActionHandlers {
  action: ResumeExamAction;
}

export const ResumeExamHeroCard: React.FC<ResumeExamHeroCardProps> = ({ action, onOpenExam }) => {
  const theme = useSuryoyeTheme();
  return (
    <View
      style={[heroCardStyles.heroCard, { backgroundColor: theme.error, shadowColor: theme.error }]}
    >
      <Pressable
        onPress={() => onOpenExam(action.session.examKey)}
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={heroCardStyles.heroTopRow}>
          <View style={heroCardStyles.kickerRow}>
            <Clock size={13} color={theme.onError} />
            <Text style={heroCardStyles.heroKicker}>TOETS LOOPT</Text>
          </View>
          <View style={heroCardStyles.heroPill}>
            <Text style={heroCardStyles.heroPillText}>
              {formatHeroRemaining(action.remainingSec)} over
            </Text>
          </View>
        </View>

        <Text style={heroCardStyles.heroMainTitle}>{action.titleNl}</Text>
        <Text style={heroCardStyles.heroSubText}>
          {action.subtitleNl} (vraag {action.session.currentIndex + 1} van{" "}
          {action.session.totalQuestions})
        </Text>

        <View style={heroCardStyles.heroFooterRow}>
          <Text style={heroCardStyles.heroHint}>De klok loopt door</Text>
          <View style={heroCardStyles.heroCtaBtn}>
            {/* contrast-allow: white-pill */}
            <Text style={[heroCardStyles.heroCtaText, { color: theme.error }]}>Hervat toets</Text>
            {/* contrast-allow: white-pill */}
            <ArrowRight size={15} color={theme.error} />
          </View>
        </View>
      </Pressable>
    </View>
  );
};

interface ExpiredExamHeroCardProps extends DashboardHeroActionHandlers {
  action: ExpiredExamAction;
}

export const ExpiredExamHeroCard: React.FC<ExpiredExamHeroCardProps> = ({ action, onOpenExam }) => {
  const theme = useSuryoyeTheme();
  return (
    <View
      style={[
        heroCardStyles.heroCard,
        { backgroundColor: theme.terracotta, shadowColor: theme.terracotta },
      ]}
    >
      <Pressable
        onPress={() => onOpenExam(action.session.examKey)}
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={heroCardStyles.heroTopRow}>
          <View style={heroCardStyles.kickerRow}>
            <AlertTriangle size={13} color={theme.onTerracotta} />
            <Text style={heroCardStyles.heroKicker}>TOETS VERLOPEN</Text>
          </View>
        </View>

        <Text style={heroCardStyles.heroMainTitle}>{action.titleNl}</Text>
        <Text style={heroCardStyles.heroSubText}>
          De tijd is verlopen. Bekijk je uitslag en aandachtspunten.
        </Text>

        <View style={heroCardStyles.heroFooterRow}>
          <Text style={heroCardStyles.heroHint}>{action.subtitleNl}</Text>
          <View style={heroCardStyles.heroCtaBtn}>
            <Text
              // contrast-allow: white-pill
              style={[heroCardStyles.heroCtaText, { color: theme.terracotta }]}
            >
              Bekijk uitslag
            </Text>
            {/* contrast-allow: white-pill */}
            <ArrowRight size={15} color={theme.terracotta} />
          </View>
        </View>
      </Pressable>
    </View>
  );
};
