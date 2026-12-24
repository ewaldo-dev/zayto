import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, ClipboardCheck, Lock } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { LearningNextAction } from "../../../engine/learningProgress";
import {
  DashboardHeroActionHandlers,
  formatHeroPhasePillNl,
  HeroSecondaryLessonLink,
} from "./HeroCardParts";
import { heroCardStyles } from "./heroCardStyles";

type RemediateExamAction = Extract<LearningNextAction, { kind: "remediate_exam" }>;
type ChapterExamAction = Extract<LearningNextAction, { kind: "chapter_exam" }>;

interface RemediateExamHeroCardProps extends DashboardHeroActionHandlers {
  action: RemediateExamAction;
}

export const RemediateExamHeroCard: React.FC<RemediateExamHeroCardProps> = ({
  action,
  onOpenLesson,
}) => {
  const theme = useSuryoyeTheme();
  const { lesson, examKey } = action;
  const phasePillLabel = formatHeroPhasePillNl(lesson.orderIndex);

  return (
    <View
      style={[
        heroCardStyles.heroCard,
        { backgroundColor: theme.terracotta, shadowColor: theme.terracotta },
      ]}
    >
      <Pressable
        onPress={() =>
          onOpenLesson(lesson.id, `mode=remediation&examKey=${encodeURIComponent(examKey)}`)
        }
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={heroCardStyles.heroTopRow}>
          <View style={heroCardStyles.kickerRow}>
            <Lock size={13} color={theme.onTerracotta} />
            <Text style={heroCardStyles.heroKicker}>FOUTEN OEFENEN</Text>
          </View>
          {phasePillLabel && (
            <View style={heroCardStyles.heroPill}>
              <Text style={heroCardStyles.heroPillText}>{phasePillLabel}</Text>
            </View>
          )}
        </View>

        <DualScriptText
          serto={lesson.titleSuraytSerto}
          latin={lesson.titleSuraytLat}
          variant="xl"
          bold
          color={theme.onTerracotta}
          subtitleColor={theme.onTerracottaMuted}
        />

        <Text style={heroCardStyles.heroTitleNl}>{lesson.titleNl}</Text>

        <View style={heroCardStyles.recoveryStepsRow}>
          <View style={heroCardStyles.recoveryStepActive}>
            {/* contrast-allow: white-pill */}
            <Text style={[heroCardStyles.recoveryStepNum, { color: theme.terracotta }]}>1</Text>
          </View>
          <Text style={heroCardStyles.recoveryStepLabel}>5 fouten oefenen</Text>
          <ArrowRight size={12} color={theme.onTerracottaMuted} />
          <View style={heroCardStyles.recoveryStepLocked}>
            <Text style={heroCardStyles.recoveryStepLockedNum}>2</Text>
          </View>
          <Text style={heroCardStyles.recoveryStepMuted}>Herkansing</Text>
        </View>

        <View style={heroCardStyles.heroFooterRow}>
          <Text style={heroCardStyles.heroHint}>Speel je toets weer vrij</Text>
          <View style={heroCardStyles.heroCtaBtn}>
            {/* contrast-allow: white-pill */}
            <Text style={[heroCardStyles.heroCtaText, { color: theme.terracotta }]}>
              Oefen fouten
            </Text>
            {/* contrast-allow: white-pill */}
            <ArrowRight size={15} color={theme.terracotta} />
          </View>
        </View>
      </Pressable>

      <HeroSecondaryLessonLink
        lesson={action.secondaryLesson}
        lockNoteNl={action.lockNoteNl}
        onOpenLesson={onOpenLesson}
      />
    </View>
  );
};

interface ChapterExamHeroCardProps extends DashboardHeroActionHandlers {
  action: ChapterExamAction;
}

export const ChapterExamHeroCard: React.FC<ChapterExamHeroCardProps> = ({
  action,
  onOpenExam,
  onOpenLesson,
}) => {
  const theme = useSuryoyeTheme();
  const { lesson, examKey } = action;
  const phasePillLabel = formatHeroPhasePillNl(lesson.orderIndex);

  return (
    <View
      style={[
        heroCardStyles.heroCard,
        { backgroundColor: theme.primary, shadowColor: theme.primary },
      ]}
    >
      <Pressable
        onPress={() => onOpenExam(examKey)}
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={heroCardStyles.heroTopRow}>
          <View style={heroCardStyles.kickerRow}>
            <ClipboardCheck size={14} color={theme.onPrimary} />
            <Text style={heroCardStyles.heroKicker}>HOOFDSTUKTOETS KLAAR</Text>
          </View>
          {phasePillLabel && (
            <View style={heroCardStyles.heroPill}>
              <Text style={heroCardStyles.heroPillText}>{phasePillLabel}</Text>
            </View>
          )}
        </View>

        <DualScriptText
          serto={lesson.titleSuraytSerto}
          latin={lesson.titleSuraytLat}
          variant="xl"
          bold
          color={theme.onPrimary}
          subtitleColor={theme.onPrimaryMuted}
        />

        <Text style={heroCardStyles.heroTitleNl}>{lesson.titleNl}</Text>

        <View style={heroCardStyles.heroFooterRowSpaced}>
          <Text style={heroCardStyles.heroHint}>12 vragen (min. 80% nodig)</Text>
          <View style={heroCardStyles.heroCtaBtn}>
            {/* contrast-allow: white-pill */}
            <Text style={[heroCardStyles.heroCtaText, { color: theme.primary }]}>Start toets</Text>
            {/* contrast-allow: white-pill */}
            <ArrowRight size={15} color={theme.primary} />
          </View>
        </View>
      </Pressable>

      <HeroSecondaryLessonLink
        lesson={action.secondaryLesson}
        lockNoteNl={action.lockNoteNl}
        onOpenLesson={onOpenLesson}
      />
    </View>
  );
};
