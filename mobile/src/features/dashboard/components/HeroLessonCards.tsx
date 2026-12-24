import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Award, Clock, Layers, RotateCcw } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText } from "../../../theme/typography";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { LearningNextAction } from "../../../engine/learningProgress";
import {
  estimateRoundMinutes,
  getLessonRoundMeta,
  getShortLessonTitle,
} from "../../../engine/learningPathMeta";
import { DashboardHeroActionHandlers, formatHeroPhasePillNl } from "./HeroCardParts";
import { heroCardStyles } from "./heroCardStyles";

type ScriptLessonAction = Extract<LearningNextAction, { kind: "script_lesson" }>;
type LessonAction = Extract<LearningNextAction, { kind: "lesson" }>;
type CompletedAction = Extract<LearningNextAction, { kind: "completed" }>;

interface ScriptLessonHeroCardProps extends DashboardHeroActionHandlers {
  action: ScriptLessonAction;
}

export const ScriptLessonHeroCard: React.FC<ScriptLessonHeroCardProps> = ({
  action,
  onOpenScriptLesson,
}) => {
  const theme = useSuryoyeTheme();
  const { lesson, completedCount, totalCount } = action;
  const extraCount = Math.max(0, lesson.previewTotalCount - lesson.previewPairs.length);

  return (
    <Pressable
      onPress={() => onOpenScriptLesson(lesson.id)}
      style={({ pressed }) => [
        heroCardStyles.heroCard,
        {
          backgroundColor: theme.primary,
          shadowColor: theme.primary,
          opacity: pressed ? 0.94 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <View style={heroCardStyles.heroTopRow}>
        <Text style={heroCardStyles.heroKicker}>
          LES {lesson.order} VAN {totalCount}
        </Text>
        <View style={heroCardStyles.heroPill}>
          <Text style={heroCardStyles.heroPillText}>Fase 1: Het schrift</Text>
        </View>
      </View>

      <View style={heroCardStyles.scriptTilesRow}>
        {lesson.previewPairs.map((pair) => (
          <View key={`${lesson.id}_${pair.serto}`} style={heroCardStyles.scriptPreviewTile}>
            <Text style={heroCardStyles.scriptPreviewGlyph}>{padSertoText(pair.serto)}</Text>
            <Text style={heroCardStyles.scriptPreviewSound}>{pair.sound}</Text>
          </View>
        ))}
        {extraCount > 0 && (
          <View style={heroCardStyles.scriptPreviewMore}>
            <Text style={heroCardStyles.scriptPreviewMoreText}>+{extraCount}</Text>
          </View>
        )}
      </View>

      <Text style={heroCardStyles.scriptHeroTitle}>{lesson.dashboardTitleNl}</Text>
      <Text style={heroCardStyles.scriptHeroActivity}>{lesson.shortActivityNl}</Text>

      <View style={heroCardStyles.heroCtaFull}>
        {/* contrast-allow: white-pill */}
        <Text style={[heroCardStyles.heroCtaText, { color: theme.primary }]}>
          {completedCount > 0 ? `Ga verder met les ${lesson.order}` : `Start les ${lesson.order}`}
        </Text>
        {/* contrast-allow: white-pill */}
        <ArrowRight size={16} color={theme.primary} />
      </View>
    </Pressable>
  );
};

interface LessonHeroCardProps extends DashboardHeroActionHandlers {
  action: LessonAction;
}

export const LessonHeroCard: React.FC<LessonHeroCardProps> = ({ action, onOpenLesson }) => {
  const theme = useSuryoyeTheme();
  const { lesson } = action;
  const phasePillLabel = formatHeroPhasePillNl(lesson.orderIndex);
  const roundMeta = getLessonRoundMeta(lesson.learnedWords, lesson.totalWords, 4);
  const shortTitle = getShortLessonTitle(lesson.orderIndex, lesson.titleNl);
  const estMinutes = estimateRoundMinutes(lesson.totalWords, lesson.learnedWords, 4);

  return (
    <Pressable
      onPress={() => onOpenLesson(lesson.id)}
      style={({ pressed }) => [
        heroCardStyles.heroCard,
        {
          backgroundColor: theme.primary,
          shadowColor: theme.primary,
          opacity: pressed ? 0.94 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <View style={heroCardStyles.heroTopRow}>
        <Text style={heroCardStyles.heroKicker}>
          {lesson.learnedWords > 0 ? "GA VERDER" : "VOLGENDE LES"}
        </Text>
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

      <Text style={heroCardStyles.heroTitleNl}>
        Les {lesson.orderIndex}: {shortTitle}
      </Text>

      <View style={heroCardStyles.heroProgressWrap}>
        <View style={heroCardStyles.heroProgressTrack}>
          <View
            style={[heroCardStyles.heroProgressFill, { width: `${lesson.progressPercent}%` }]}
          />
        </View>
        <View style={heroCardStyles.heroProgressMetaRow}>
          <Text style={heroCardStyles.heroProgressMeta}>
            Ronde {roundMeta.currentRound} van {roundMeta.totalRounds}
          </Text>
          <View style={heroCardStyles.heroProgressDuration}>
            <Clock size={11} color="rgba(255, 255, 255, 0.85)" />
            <Text style={heroCardStyles.heroProgressMeta}>± {estMinutes} min</Text>
          </View>
        </View>
      </View>

      <View style={heroCardStyles.heroFooterRow}>
        <Text style={heroCardStyles.heroHint}>
          {lesson.learnedWords > 0
            ? `${lesson.learnedWords} van ${lesson.totalWords} woorden`
            : `${lesson.totalWords} nieuwe woorden`}
        </Text>
        <View style={heroCardStyles.heroCtaBtn}>
          {/* contrast-allow: white-pill */}
          <Text style={[heroCardStyles.heroCtaText, { color: theme.primary }]}>
            {lesson.learnedWords > 0 ? "Ga verder" : "Start les"}
          </Text>
          {/* contrast-allow: white-pill */}
          <ArrowRight size={15} color={theme.primary} />
        </View>
      </View>
    </Pressable>
  );
};

interface CompletedHeroCardProps extends DashboardHeroActionHandlers {
  action: CompletedAction;
}

export const CompletedHeroCard: React.FC<CompletedHeroCardProps> = ({
  action,
  onOpenLesson,
  onOpenReview,
}) => {
  const theme = useSuryoyeTheme();
  const refreshTitle = action.refreshLesson
    ? getShortLessonTitle(action.refreshLesson.orderIndex, action.refreshLesson.titleNl)
    : null;

  return (
    <View
      style={[heroCardStyles.heroCard, { backgroundColor: theme.olive, shadowColor: theme.olive }]}
    >
      <Pressable onPress={onOpenReview} style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}>
        <View style={heroCardStyles.heroTopRow}>
          <View style={heroCardStyles.kickerRow}>
            <Award size={14} color={theme.onOlive} />
            <Text style={heroCardStyles.heroKicker}>CURSUS VOLTOOID</Text>
          </View>
          <View style={heroCardStyles.heroPill}>
            <Text style={heroCardStyles.heroPillText}>
              {action.passedChapters}/{action.totalChapters}
            </Text>
          </View>
        </View>

        <Text style={heroCardStyles.heroMainTitle}>Alle hoofdstukken gehaald</Text>
        <Text style={heroCardStyles.heroSubText}>
          {action.passedPhases}/{action.totalPhases} fasetoetsen behaald. Houd je Surayt scherp met
          gespreide herhaling.
        </Text>

        <View style={heroCardStyles.heroFooterRow}>
          <Text style={heroCardStyles.heroHint}>Blijf op niveau</Text>
          <View style={heroCardStyles.heroCtaBtn}>
            {/* contrast-allow: white-pill */}
            <Layers size={14} color={theme.olive} />
            {/* contrast-allow: white-pill */}
            <Text style={[heroCardStyles.heroCtaText, { color: theme.olive }]}>
              Oefen flashcards
            </Text>
          </View>
        </View>
      </Pressable>

      {action.refreshLesson && refreshTitle && (
        <Pressable
          onPress={() => onOpenLesson(action.refreshLesson!.id, "mode=refresh")}
          hitSlop={6}
          style={({ pressed }) => [
            heroCardStyles.secondaryEscapeRow,
            {
              borderTopColor: "rgba(255, 255, 255, 0.2)",
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <View style={heroCardStyles.kickerRow}>
            <RotateCcw size={12} color="rgba(255, 255, 255, 0.86)" />
            <Text style={heroCardStyles.secondaryEscapeText}>Fris {refreshTitle} op</Text>
          </View>
          <ArrowRight size={13} color="rgba(255, 255, 255, 0.9)" />
        </Pressable>
      )}
    </View>
  );
};
