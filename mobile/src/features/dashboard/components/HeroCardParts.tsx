import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Lock } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { LessonWithProgress } from "../../../core/db/repositories";
import {
  getDisplayPhaseNumberForOrder,
  getShortLessonTitle,
} from "../../../engine/learningPathMeta";
import { ScriptLessonId } from "../../alphabet/engine/scriptCurriculum";
import { heroCardStyles } from "./heroCardStyles";

export interface DashboardHeroActionHandlers {
  onOpenLesson: (lessonId: string, query?: string) => void;
  onOpenExam: (examKey: string) => void;
  onOpenReview: () => void;
  onOpenScriptLesson: (lessonId: ScriptLessonId) => void;
}

export function formatHeroRemaining(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function formatHeroPhasePillNl(orderIndex: number): string | null {
  const displayPhaseNumber = getDisplayPhaseNumberForOrder(orderIndex);
  return displayPhaseNumber !== null ? `Fase ${displayPhaseNumber}` : null;
}

interface HeroSecondaryLessonLinkProps {
  lesson: LessonWithProgress | null;
  darkInk?: boolean;
  lockNoteNl?: string | null;
  onOpenLesson: (lessonId: string, query?: string) => void;
}

export const HeroSecondaryLessonLink: React.FC<HeroSecondaryLessonLinkProps> = ({
  lesson,
  darkInk = false,
  lockNoteNl = null,
  onOpenLesson,
}) => {
  const theme = useSuryoyeTheme();

  if (!lesson) {
    if (!lockNoteNl) return null;
    return (
      <View
        style={[
          heroCardStyles.secondaryEscapeRow,
          {
            borderTopColor: darkInk ? "rgba(35, 31, 28, 0.16)" : "rgba(255, 255, 255, 0.2)",
          },
        ]}
      >
        <View style={heroCardStyles.kickerRow}>
          <Lock size={12} color={darkInk ? theme.onSaffron : theme.onTerracottaMuted} />
          <Text
            style={[
              heroCardStyles.secondaryEscapeText,
              { color: darkInk ? theme.onSaffronMuted : theme.onTerracottaMuted },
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
      hitSlop={6}
      style={({ pressed }) => [
        heroCardStyles.secondaryEscapeRow,
        {
          borderTopColor: darkInk ? "rgba(35, 31, 28, 0.16)" : "rgba(255, 255, 255, 0.2)",
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <Text
        style={[
          heroCardStyles.secondaryEscapeText,
          { color: darkInk ? theme.onSaffronMuted : theme.onPrimaryMuted },
        ]}
      >
        Of ga alvast verder met {shortTitle}
      </Text>
      <ArrowRight size={13} color={darkInk ? theme.onSaffron : theme.onPrimary} />
    </Pressable>
  );
};
