import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, Award, Clock, Layers, RotateCcw } from "lucide-react-native";
import { SmoothProgressBar } from "@suryoye-ui";
import {
  computeVisibleProgressPct,
  formatChapterRoundMetaNl,
} from "../../../core/progress/goalGradientModel";
import { useSuryoyeTheme, withAlpha } from "../../../theme/colors";
import { padSertoText } from "../../../theme/typography";
import { DualScriptText } from "../../../components/typography/DualScriptText";
import { LearningNextAction } from "../../../engine/learningProgress";
import {
  estimateRoundMinutes,
  getLessonRoundMeta,
  getShortLessonTitle,
} from "../../../engine/learningPathMeta";
import { DashboardHeroActionHandlers, formatHeroPhasePillNl } from "./HeroCardParts";
import { createHeroCardStyles } from "./heroCardStyles";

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
  const styles = createHeroCardStyles(theme);
  const { lesson, completedCount, totalCount } = action;
  const extraCount = Math.max(0, lesson.previewTotalCount - lesson.previewPairs.length);

  return (
    <Pressable
      onPress={() => onOpenScriptLesson(lesson.id)}
      style={({ pressed }) => [
        styles.heroCard,
        {
          backgroundColor: theme.primary,
          shadowColor: theme.primary,
          opacity: pressed ? 0.94 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <View style={styles.heroTopRow}>
        <Text style={styles.heroKicker}>
          LES {lesson.order} VAN {totalCount}
        </Text>
        <View style={styles.heroPill}>
          <Text style={styles.heroPillText}>Fase 1: Het schrift</Text>
        </View>
      </View>

      <View style={styles.scriptTilesRow}>
        {lesson.previewPairs.map((pair) => (
          <View key={`${lesson.id}_${pair.serto}`} style={styles.scriptPreviewTile}>
            <Text style={styles.scriptPreviewGlyph}>{padSertoText(pair.serto)}</Text>
            <Text style={styles.scriptPreviewSound}>{pair.sound}</Text>
          </View>
        ))}
        {extraCount > 0 && (
          <View style={styles.scriptPreviewMore}>
            <Text style={styles.scriptPreviewMoreText}>+{extraCount}</Text>
          </View>
        )}
      </View>

      <Text style={styles.scriptHeroTitle}>{lesson.dashboardTitleNl}</Text>
      <Text style={styles.scriptHeroActivity}>{lesson.shortActivityNl}</Text>

      <View style={[styles.heroCtaFull, { backgroundColor: theme.onPrimary }]}>
        {/* contrast-allow: white-pill */}
        <Text style={[styles.heroCtaText, { color: theme.primary }]}>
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
  const styles = createHeroCardStyles(theme);
  const { lesson } = action;
  const phasePillLabel = formatHeroPhasePillNl(lesson.orderIndex);
  const roundMeta = getLessonRoundMeta(lesson.learnedWords, lesson.totalWords, 4);
  const shortTitle = getShortLessonTitle(lesson.orderIndex, lesson.titleNl);
  const estMinutes = estimateRoundMinutes(lesson.totalWords, lesson.learnedWords, 4);

  return (
    <Pressable
      onPress={() => onOpenLesson(lesson.id)}
      style={({ pressed }) => [
        styles.heroCard,
        {
          backgroundColor: theme.primary,
          shadowColor: theme.primary,
          opacity: pressed ? 0.94 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <View style={styles.heroTopRow}>
        <Text style={styles.heroKicker}>
          {lesson.learnedWords > 0 ? "GA VERDER" : "VOLGENDE LES"}
        </Text>
        {phasePillLabel && (
          <View style={styles.heroPill}>
            <Text style={styles.heroPillText}>{phasePillLabel}</Text>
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

      <Text style={styles.heroTitleNl}>
        Les {lesson.orderIndex}: {shortTitle}
      </Text>

      <View style={styles.heroProgressWrap}>
        <SmoothProgressBar
          progressPct={computeVisibleProgressPct(lesson.learnedWords, lesson.totalWords)}
          trackColor={withAlpha(theme.onPrimary, 0.25)}
          fillColor={theme.onPrimary}
          height={6}
        />
        <View style={styles.heroProgressMetaRow}>
          <Text style={styles.heroProgressMeta}>
            {formatChapterRoundMetaNl(roundMeta.currentRound, roundMeta.totalRounds, "before_round")}
          </Text>
          <View style={styles.heroProgressDuration}>
            <Clock size={11} color={theme.onPrimaryMuted} />
            <Text style={styles.heroProgressMeta}>± {estMinutes} min</Text>
          </View>
        </View>
      </View>

      <View style={styles.heroFooterRow}>
        <Text style={styles.heroHint}>
          {lesson.learnedWords > 0
            ? `${lesson.learnedWords} van ${lesson.totalWords} woorden`
            : `${lesson.totalWords} nieuwe woorden`}
        </Text>
        <View style={[styles.heroCtaBtn, { backgroundColor: theme.onPrimary }]}>
          {/* contrast-allow: white-pill */}
          <Text style={[styles.heroCtaText, { color: theme.primary }]}>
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
  const styles = createHeroCardStyles(theme);
  const refreshTitle = action.refreshLesson
    ? getShortLessonTitle(action.refreshLesson.orderIndex, action.refreshLesson.titleNl)
    : null;

  return (
    <View style={[styles.heroCard, { backgroundColor: theme.olive, shadowColor: theme.olive }]}>
      <Pressable onPress={onOpenReview} style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}>
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            <Award size={14} color={theme.onOlive} />
            <Text style={styles.heroKicker}>CURSUS VOLTOOID</Text>
          </View>
          <View style={styles.heroPill}>
            <Text style={styles.heroPillText}>
              {action.passedChapters}/{action.totalChapters}
            </Text>
          </View>
        </View>

        <Text style={styles.heroMainTitle}>Alle hoofdstukken gehaald</Text>
        <Text style={styles.heroSubText}>
          {action.passedPhases}/{action.totalPhases} fasetoetsen behaald. Houd je Surayt scherp met
          gespreide herhaling.
        </Text>

        <View style={styles.heroFooterRow}>
          <Text style={styles.heroHint}>Blijf op niveau</Text>
          <View style={[styles.heroCtaBtn, { backgroundColor: theme.onOlive }]}>
            {/* contrast-allow: white-pill */}
            <Layers size={14} color={theme.olive} />
            {/* contrast-allow: white-pill */}
            <Text style={[styles.heroCtaText, { color: theme.olive }]}>Oefen flashcards</Text>
          </View>
        </View>
      </Pressable>

      {action.refreshLesson && refreshTitle && (
        <Pressable
          onPress={() => onOpenLesson(action.refreshLesson!.id, { mode: "refresh" })}
          hitSlop={6}
          style={({ pressed }) => [
            styles.secondaryEscapeRow,
            styles.secondaryEscapeSolidBorder,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <View style={styles.kickerRow}>
            <RotateCcw size={12} color={theme.onSolidMuted} />
            <Text style={styles.secondaryEscapeText}>Fris {refreshTitle} op</Text>
          </View>
          <ArrowRight size={13} color={theme.onSolid} />
        </Pressable>
      )}
    </View>
  );
};
