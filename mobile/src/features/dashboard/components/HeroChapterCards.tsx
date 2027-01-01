import React from "react";
import { useIsFocused } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, ClipboardCheck, Lock } from "lucide-react-native";
import { GlassRim, LavaBackground } from "@suryoye-ui";
import { formatExamRequirementNl } from "../../../core/config/examLevelOptions";
import { CHAPTER_EXAM_QUESTION_COUNT } from "../../../engine/examEngine";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { getShortLessonTitle } from "../../../engine/learningPathMeta";
import { LearningNextAction } from "../../../engine/learningProgress";
import {
  DashboardHeroActionHandlers,
  HeroCta,
  HeroSecondaryLessonLink,
  HeroTitleBlock,
} from "./HeroCardParts";
import { createHeroCardStyles, HERO_CARD_RADIUS } from "./heroCardStyles";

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
  const isFocused = useIsFocused();
  const styles = createHeroCardStyles(theme);
  const { lesson, examKey } = action;

  return (
    <View
      style={[
        styles.heroCard,
        { backgroundColor: theme.terracotta, shadowColor: theme.terracotta },
      ]}
    >
      <LavaBackground radius={HERO_CARD_RADIUS} tone="terracotta" animated={isFocused} />
      <GlassRim radius={HERO_CARD_RADIUS} />
      <Pressable
        onPress={() => onOpenLesson(lesson.id, { mode: "remediation", examKey })}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            <Lock size={13} color={theme.onTerracotta} />
            <Text style={styles.heroKicker}>FOUTEN OEFENEN</Text>
          </View>
        </View>

        <HeroTitleBlock
          titleNl={getShortLessonTitle(lesson.orderIndex, lesson.titleNl)}
          lesson={lesson}
          ink={theme.onTerracotta}
        />

        <View style={styles.recoveryStepsRow}>
          <View style={[styles.recoveryStepActive, { backgroundColor: theme.onTerracotta }]}>
            {/* contrast-allow: white-pill */}
            <Text style={[styles.recoveryStepNum, { color: theme.terracotta }]}>1</Text>
          </View>
          <Text style={styles.recoveryStepLabel}>5 fouten oefenen</Text>
          <ArrowRight size={12} color={theme.onTerracottaMuted} />
          <View style={styles.recoveryStepLocked}>
            <Text style={styles.recoveryStepLockedNum}>2</Text>
          </View>
          <Text style={styles.recoveryStepMuted}>Herkansing</Text>
        </View>

        <View style={styles.heroFooter}>
          <Text style={styles.heroHint}>Speel je toets weer vrij</Text>
          <HeroCta
            label="Oefen fouten"
            cutout
            // contrast-allow: white-pill
            fill={theme.onTerracotta}
            // contrast-allow: white-pill
            ink={theme.terracotta}
          />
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
  const isFocused = useIsFocused();
  const styles = createHeroCardStyles(theme);
  const examLevel = useAppStore((s) => s.examLevel);
  const { lesson, examKey } = action;

  return (
    <View style={[styles.heroCard, { backgroundColor: theme.primary, shadowColor: theme.primary }]}>
      <LavaBackground radius={HERO_CARD_RADIUS} animated={isFocused} />
      <GlassRim radius={HERO_CARD_RADIUS} />
      <Pressable
        onPress={() => onOpenExam(examKey)}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            <ClipboardCheck size={14} color={theme.onPrimary} />
            <Text style={styles.heroKicker}>HOOFDSTUKTOETS KLAAR</Text>
          </View>
        </View>

        <HeroTitleBlock
          titleNl={getShortLessonTitle(lesson.orderIndex, lesson.titleNl)}
          lesson={lesson}
          ink={theme.onPrimary}
        />

        <View style={styles.heroFooterSpaced}>
          <Text style={styles.heroHint}>
            {formatExamRequirementNl(examLevel, CHAPTER_EXAM_QUESTION_COUNT)}
          </Text>
          <HeroCta
            label="Start toets"
            cutout
            // contrast-allow: white-pill
            fill={theme.onPrimary}
            // contrast-allow: white-pill
            ink={theme.heroLavaDeep}
          />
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
