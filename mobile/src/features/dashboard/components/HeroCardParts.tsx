import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Lock, type LucideIcon } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { LessonWithProgress } from "../../../core/db/repositories";
import { getShortLessonTitle } from "../../../engine/learningPathMeta";
import { ScriptLessonId } from "../../alphabet/engine/scriptCurriculum";
import type { LessonRouteParams } from "../../lesson/model/lessonCompletionModel";
import { createHeroCardStyles } from "./heroCardStyles";

export interface DashboardHeroActionHandlers {
  onOpenLesson: (lessonId: string, params?: LessonRouteParams) => void;
  onOpenExam: (examKey: string) => void;
  onOpenReview: () => void;
  onOpenScriptLesson: (lessonId: ScriptLessonId) => void;
  onOpenLearnPath: () => void;
  onExamExpired?: () => void;
}

interface HeroSecondaryRowProps {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  /** For cards with a light fill, such as saffron. */
  darkInk?: boolean;
}

/**
 * The quiet second action at the bottom of a hero card. It stays local because no shared button
 * carries the `on*` inks that text needs on a solid fill.
 */
export const HeroSecondaryRow: React.FC<HeroSecondaryRowProps> = ({
  label,
  onPress,
  icon: Icon,
  darkInk = false,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const mutedInk = darkInk ? theme.onSaffronMuted : theme.onSolidMuted;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={{ top: 8, bottom: 8 }}
      style={({ pressed }) => [
        styles.secondaryEscapeRow,
        darkInk ? styles.secondaryEscapeInkBorder : styles.secondaryEscapeSolidBorder,
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <View style={styles.kickerRow}>
        {Icon && <Icon size={12} color={mutedInk} />}
        <Text style={[styles.secondaryEscapeText, { color: mutedInk }]}>{label}</Text>
      </View>
      <ArrowRight size={13} color={darkInk ? theme.onSaffron : theme.onSolid} />
    </Pressable>
  );
};

interface HeroSecondaryLessonLinkProps {
  lesson: LessonWithProgress | null;
  darkInk?: boolean;
  lockNoteNl?: string | null;
  onOpenLesson: (lessonId: string, params?: LessonRouteParams) => void;
}

export const HeroSecondaryLessonLink: React.FC<HeroSecondaryLessonLinkProps> = ({
  lesson,
  darkInk = false,
  lockNoteNl = null,
  onOpenLesson,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const borderStyle = darkInk ? styles.secondaryEscapeInkBorder : styles.secondaryEscapeSolidBorder;

  if (!lesson) {
    if (!lockNoteNl) return null;
    return (
      <View style={[styles.secondaryEscapeRow, borderStyle]}>
        <View style={styles.kickerRow}>
          <Lock size={12} color={darkInk ? theme.onSaffron : theme.onSolidMuted} />
          <Text
            style={[
              styles.secondaryEscapeText,
              { color: darkInk ? theme.onSaffronMuted : theme.onSolidMuted },
            ]}
          >
            {lockNoteNl}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <HeroSecondaryRow
      label={`Of ga alvast verder met ${getShortLessonTitle(lesson.orderIndex, lesson.titleNl)}`}
      darkInk={darkInk}
      onPress={() => onOpenLesson(lesson.id)}
    />
  );
};
