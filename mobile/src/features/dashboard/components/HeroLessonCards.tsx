import React from "react";
import { Pressable, Text, View } from "react-native";
import { Award, Layers, RotateCcw } from "lucide-react-native";
import { Pill, SmoothProgressBar } from "@suryoye-ui";
import {
  computeVisibleProgressPct,
  formatChapterRoundMetaNl,
} from "../../../core/progress/goalGradientModel";
import { useSuryoyeTheme, withAlpha } from "../../../theme/colors";
import { padSertoText } from "../../../theme/typography";
import { formatChapterCountsNl } from "../../../engine/chapterCountsFormatter";
import { LearningNextAction } from "../../../engine/learningProgress";
import {
  estimateRoundMinutes,
  getLessonRoundMeta,
  getShortLessonTitle,
} from "../../../engine/learningPathMeta";
import { describeLessonStart, showsFirstRound } from "../../../engine/lessonStartModel";
import {
  DashboardHeroActionHandlers,
  HeroCta,
  HeroSecondaryRow,
  HeroTitleBlock,
} from "./HeroCardParts";
import { createHeroCardStyles, HERO_CARD_RADIUS } from "./heroCardStyles";
import { GlassRim } from "../../../components/decor/GlassRim";
import { LavaBackground } from "../../../components/decor/LavaBackground";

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
      <LavaBackground radius={HERO_CARD_RADIUS} />
      <GlassRim radius={HERO_CARD_RADIUS} />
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

      <HeroCta
        label={
          completedCount > 0 ? "Ga verder" : "Start les"
        }
        cutout
        // contrast-allow: white-pill
        fill={theme.onPrimary}
        // contrast-allow: white-pill
        ink={theme.heroLavaDeep}
      />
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
  const roundMeta = getLessonRoundMeta(lesson.learnedWords, lesson.totalWords);
  const shortTitle = getShortLessonTitle(lesson.orderIndex, lesson.titleNl);
  const estMinutes = estimateRoundMinutes(lesson.totalWords, lesson.learnedWords);
  const firstRoundNl =
    firstRoundNewWords && showsFirstRound(lesson)
      ? `Eerste ronde: ${firstRoundNewWords} ${firstRoundNewWords === 1 ? "woord" : "woorden"}`
      : null;
  const startedNl = isStarted ? `${lesson.learnedWords}/${lesson.totalWords} woorden` : null;
  const metaNl = [startedNl ?? headStartNl ?? firstRoundNl, `± ${estMinutes} min`]
    .filter(Boolean)
    .join(", ");
  const lastRoundNl =
    isStarted && roundMeta.currentRound >= roundMeta.totalRounds
      ? formatChapterRoundMetaNl(roundMeta.currentRound, roundMeta.totalRounds, "before_round")
      : null;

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
      <LavaBackground radius={HERO_CARD_RADIUS} />
      <GlassRim radius={HERO_CARD_RADIUS} />
      <View style={styles.heroTopRow}>
        <Text style={styles.heroKicker}>LES {lesson.orderIndex}</Text>
      </View>

      <HeroTitleBlock titleNl={shortTitle} lesson={lesson} ink={theme.onPrimary} />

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
        {lastRoundNl && <Text style={styles.heroProgressMeta}>{lastRoundNl}</Text>}
        <Text style={styles.heroProgressMeta}>{metaNl}</Text>
      </View>

      <HeroCta
        label={isStarted ? "Ga verder" : "Start les"}
        cutout
        // contrast-allow: white-pill
        fill={theme.onPrimary}
        // contrast-allow: white-pill
        ink={theme.heroLavaDeep}
      />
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
            <Pill
              tone="solidTranslucent"
              size="xs"
              label={`${action.passedChapters}/${action.totalChapters}`}
            />
          )}
        </View>

        <Text style={styles.heroMainTitle}>
          {skippedCountsNl === null ? "Alle hoofdstukken gehaald" : "Alle fasetoetsen gehaald"}
        </Text>
        <Text style={styles.heroSubText}>
          {skippedCountsNl ?? `${action.passedPhases}/${action.totalPhases} fasetoetsen behaald`}.
          Houd je Surayt scherp met gespreide herhaling.
        </Text>

        <View style={styles.heroFooter}>
          <Text style={styles.heroHint}>Blijf op niveau</Text>
          <HeroCta
            label="Oefen flashcards"
            // contrast-allow: white-pill
            fill={theme.onOlive}
            // contrast-allow: white-pill
            ink={theme.olive}
            icon={Layers}
          />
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
