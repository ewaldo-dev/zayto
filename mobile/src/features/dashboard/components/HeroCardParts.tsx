import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Lock } from "lucide-react-native";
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

  const shortTitle = getShortLessonTitle(lesson.orderIndex, lesson.titleNl);
  return (
    <Pressable
      onPress={() => onOpenLesson(lesson.id)}
      accessibilityRole="button"
      hitSlop={{ top: 8, bottom: 8 }}
      style={({ pressed }) => [
        styles.secondaryEscapeRow,
        borderStyle,
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <Text
        style={[
          styles.secondaryEscapeText,
          { color: darkInk ? theme.onSaffronMuted : theme.onSolidMuted },
        ]}
      >
        Of ga alvast verder met {shortTitle}
      </Text>
      <ArrowRight size={13} color={darkInk ? theme.onSaffron : theme.onSolid} />
    </Pressable>
  );
};
