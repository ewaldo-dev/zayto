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
import { formatChapterCountsNl } from "../../../engine/chapterCountsFormatter";
import { LearningNextAction } from "../../../engine/learningProgress";
import {
  estimateRoundMinutes,
  getLessonRoundMeta,
  getShortLessonTitle,
} from "../../../engine/learningPathMeta";
import {
  describeLessonStart,
  formatFirstRoundNl,
  showsFirstRound,
} from "../../../engine/lessonStartModel";
import { DashboardHeroActionHandlers, HeroSecondaryRow } from "./HeroCardParts";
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
      accessibilityRole="button"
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
  /** New words in the first round; null when it does not apply or could not be read. */
  firstRoundNewWords: number | null;
}

export const LessonHeroCard: React.FC<LessonHeroCardProps> = ({
  action,
  firstRoundNewWords,
  onOpenLesson,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const { lesson } = action;
  const { isStarted, headStartNl } = describeLessonStart(lesson);
  const firstRoundNl =
    firstRoundNewWords && showsFirstRound(lesson) ? formatFirstRoundNl(firstRoundNewWords) : "";
  const roundMeta = getLessonRoundMeta(lesson.learnedWords, lesson.totalWords);
  const shortTitle = getShortLessonTitle(lesson.orderIndex, lesson.titleNl);
  const estMinutes = estimateRoundMinutes(lesson.totalWords, lesson.learnedWords);

  return (
    <Pressable
      onPress={() => onOpenLesson(lesson.id)}
      accessibilityRole="button"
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
        <Text style={styles.heroKicker}>{isStarted ? "GA VERDER" : "VOLGENDE LES"}</Text>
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
        {(isStarted || headStartNl) && (
          <SmoothProgressBar
            fullWidth
            progressPct={computeVisibleProgressPct(lesson.learnedWords, lesson.totalWords)}
            trackColor={withAlpha(theme.onPrimary, 0.25)}
            fillColor={theme.onPrimary}
            height={6}
          />
        )}
        <View style={styles.heroProgressMetaRow}>
          <Text style={styles.heroProgressMeta}>
            {isStarted
              ? formatChapterRoundMetaNl(
                  roundMeta.currentRound,
                  roundMeta.totalRounds,
                  "before_round"
                )
              : (headStartNl ?? firstRoundNl)}
          </Text>
          <View style={styles.heroProgressDuration}>
            <Clock size={11} color={theme.onPrimaryMuted} />
            <Text style={styles.heroProgressDurationText}>± {estMinutes} min</Text>
          </View>
        </View>
      </View>

      <View style={styles.heroFooterRow}>
        {!headStartNl && (
          <Text style={styles.heroHint}>
            {isStarted
              ? `${lesson.learnedWords} van ${lesson.totalWords} woorden`
              : `${lesson.totalWords} ${lesson.totalWords === 1 ? "woord" : "woorden"} in deze les`}
          </Text>
        )}
        <View style={[styles.heroCtaBtn, { backgroundColor: theme.onPrimary }]}>
          {/* contrast-allow: white-pill */}
          <Text style={[styles.heroCtaText, { color: theme.primary }]}>
            {isStarted ? "Ga verder" : "Start les"}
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
  onOpenLearnPath,
}) => {
  const theme = useSuryoyeTheme();
  const styles = createHeroCardStyles(theme);
  const { refreshLesson, firstSkippedLesson } = action;
  const skippedCountsNl = formatChapterCountsNl(action);

  const secondary = refreshLesson
    ? {
        label: `Fris ${getShortLessonTitle(refreshLesson.orderIndex, refreshLesson.titleNl)} op`,
        onPress: () => onOpenLesson(refreshLesson.id, { mode: "refresh" }),
      }
    : firstSkippedLesson
      ? {
          label: `Begin met ${getShortLessonTitle(firstSkippedLesson.orderIndex, firstSkippedLesson.titleNl)}`,
          onPress: () => onOpenLesson(firstSkippedLesson.id),
        }
      : { label: "Naar leerpad", onPress: onOpenLearnPath };

  return (
    <View style={[styles.heroCard, { backgroundColor: theme.olive, shadowColor: theme.olive }]}>
      <Pressable
        onPress={onOpenReview}
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.94 : 1 })}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.kickerRow}>
            <Award size={14} color={theme.onOlive} />
            <Text style={styles.heroKicker}>CURSUS VOLTOOID</Text>
          </View>
          {skippedCountsNl === null && (
            <View style={styles.heroPill}>
              <Text style={styles.heroPillText}>
                {action.passedChapters}/{action.totalChapters}
              </Text>
            </View>
          )}
        </View>

        <Text style={styles.heroMainTitle}>
          {skippedCountsNl === null ? "Alle hoofdstukken gehaald" : "Alle fasetoetsen gehaald"}
        </Text>
        <Text style={styles.heroSubText}>
          {skippedCountsNl ?? `${action.passedPhases}/${action.totalPhases} fasetoetsen behaald`}.
          Houd je Surayt scherp met gespreide herhaling.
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

      <HeroSecondaryRow
        label={secondary.label}
        icon={refreshLesson ? RotateCcw : undefined}
        onPress={secondary.onPress}
      />
    </View>
  );
};
