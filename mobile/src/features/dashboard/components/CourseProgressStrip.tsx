import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { SurfaceCard } from "@suryoye-ui";
import { formatMilestoneProximityNl } from "../../../core/progress/goalGradientModel";
import type { LessonWithProgress } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { LearningProgressSnapshot } from "../../../engine/learningProgress";
import { hasStartedLesson } from "../../../engine/lessonStartModel";
import { splitPhaseIntoBlocks } from "../../learning-path/engine/learnPathPhaseModel";

interface CourseProgressStripProps {
  progress: LearningProgressSnapshot;
  compact?: boolean;
  onPress: () => void;
}

interface ProgressSegment {
  key: string;
  fillPct: number;
  isActive?: boolean;
  startsNewBlock?: boolean;
}

const EXAM_READY_SEGMENT_PCT = 80;
const MIN_IN_PROGRESS_SEGMENT_PCT = 18;
const MAX_IN_PROGRESS_SEGMENT_PCT = 68;

function resolveChapterFillPct(lesson: LessonWithProgress, isActive: boolean): number {
  switch (lesson.chapterState) {
    case "passed":
      return 100;
    case "ready_for_exam":
    case "needs_remediation":
      return EXAM_READY_SEGMENT_PCT;
    case "in_progress":
      if (hasStartedLesson(lesson)) return resolveInProgressPct(lesson.progressPercent);
      return isActive ? lesson.progressPercent : 0;
    default:
      return 0;
  }
}

function resolveInProgressPct(rawPct: number): number {
  const safe = Number.isFinite(rawPct) ? rawPct : 0;
  return Math.max(
    MIN_IN_PROGRESS_SEGMENT_PCT,
    Math.min(MAX_IN_PROGRESS_SEGMENT_PCT, Math.round(safe))
  );
}

/**
 * Dashboard phase progress card.
 * - `compact={true}` (2-column Bento alongside DailyGoalStrip): ultra-minimal Option B2 layout
 *   with vertically centered 8px olive segments and a calm secondary line only for exam status.
 * - `compact={false}` (full-width when todayXp <= 0): shows full `"Fase X: <Titel>"` header
 *   plus calm proximity (>= 50%) or exam status subtext.
 * - Uses one calm olive family (`theme.oliveText`) over `theme.borderStrong` tracks, with an
 *   honest 80% notch for `ready_for_exam`/`needs_remediation` chapters (Guardrail #8).
 */
export const CourseProgressStrip: React.FC<CourseProgressStripProps> = ({
  progress,
  compact = false,
  onPress,
}) => {
  const theme = useSuryoyeTheme();

  let titleNl: string;
  let ratioNl: string;
  let a11yLabel: string;
  let statusSubtextNl: string | undefined;
  let segments: ProgressSegment[];

  if (progress.isScriptGateActive && progress.scriptPhase) {
    const scriptPhase = progress.scriptPhase;
    const isScriptReady = scriptPhase.completedCount >= scriptPhase.totalCount;
    const fullProximityNl = formatMilestoneProximityNl(
      scriptPhase.completedCount,
      scriptPhase.totalCount,
      "les",
      "lessen",
      "Fasetoets 1"
    );

    titleNl = compact ? "Fase 1" : "Fase 1: Het schrift";
    ratioNl = `${scriptPhase.completedCount}/${scriptPhase.totalCount}`;
    statusSubtextNl = compact ? (isScriptReady ? "Fasetoets klaar" : undefined) : fullProximityNl;
    a11yLabel = `Fase 1: Het schrift, ${scriptPhase.completedCount} van ${scriptPhase.totalCount} lessen behaald${statusSubtextNl ? `, ${statusSubtextNl}` : ""}`;
    segments = scriptPhase.lessons.map((item) => ({
      key: item.lesson.id,
      fillPct:
        item.state === "completed"
          ? 100
          : item.state === "in_progress" || (item.state === "active" && item.bestScore !== null)
            ? resolveInProgressPct(item.bestScore ?? 50)
            : 0,
    }));
  } else {
    const currentPhase = progress.currentPhase;
    if (!currentPhase || progress.totalChaptersCount === 0) {
      return null;
    }

    const displayPhaseNumber = getDisplayPhaseNumber(currentPhase.phase.id);
    const phaseExamPassed = currentPhase.phaseExamPassed;
    const phaseExamReady = currentPhase.isPhaseExamReady;
    const phasePendingExamsCount = currentPhase.lessons.filter(
      (lesson) =>
        lesson.chapterState === "ready_for_exam" || lesson.chapterState === "needs_remediation"
    ).length;
    const pendingExamsCount =
      phasePendingExamsCount > 0 ? phasePendingExamsCount : progress.pendingExamsCount;
    const pendingExamLabel =
      pendingExamsCount === 1 ? "Toets klaar" : `${pendingExamsCount} toetsen klaar`;

    const fullProximityNl = phaseExamPassed
      ? undefined
      : formatMilestoneProximityNl(
          currentPhase.passedChapters,
          currentPhase.totalChapters,
          "hoofdstuk",
          "hoofdstukken",
          `Fasetoets ${displayPhaseNumber}`
        );

    titleNl = compact
      ? `Fase ${displayPhaseNumber}`
      : `Fase ${displayPhaseNumber}: ${currentPhase.phase.title}`;
    ratioNl = `${currentPhase.passedChapters}/${currentPhase.totalChapters}`;

    if (phaseExamPassed) {
      statusSubtextNl = "Fase behaald";
    } else if (phaseExamReady) {
      statusSubtextNl = compact ? "Fasetoets klaar" : fullProximityNl;
    } else if (pendingExamsCount > 0) {
      statusSubtextNl = pendingExamLabel;
    } else if (!compact) {
      statusSubtextNl = fullProximityNl;
    }

    a11yLabel = `Fase ${displayPhaseNumber}: ${currentPhase.phase.title}, ${currentPhase.passedChapters} van ${currentPhase.totalChapters} hoofdstukken gehaald${statusSubtextNl ? `, ${statusSubtextNl}` : ""}`;

    segments = splitPhaseIntoBlocks(currentPhase.lessons).flatMap((block, blockIdx) =>
      block.map((lesson, idx) => {
        const isActive = lesson.id === progress.activeLessonId && lesson.chapterState !== "passed";
        return {
          key: lesson.id,
          fillPct: resolveChapterFillPct(lesson, isActive),
          isActive,
          startsNewBlock: blockIdx > 0 && idx === 0,
        };
      })
    );
  }

  const segmentHeight = compact && !statusSubtextNl && segments.length < 5 ? 8 : 6;
  const segmentRadius = segmentHeight / 2;

  return (
    <SurfaceCard
      tone="elevated"
      padding="sm"
      onPress={onPress}
      accessibilityLabel={a11yLabel}
      style={styles.card}
    >
      <View
        style={styles.inner}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <View style={styles.topRow}>
          <Text style={[styles.phaseTitle, { color: theme.textPrimary }]}>{titleNl}</Text>
          <View style={styles.rightMeta}>
            <Text style={[styles.chapterCount, { color: theme.textSecondary }]}>{ratioNl}</Text>
            <ChevronRight size={14} color={theme.textMuted} />
          </View>
        </View>

        <View style={[styles.bodyArea, compact && styles.compactBodyArea]}>
          <View style={[styles.segmentsRow, compact && styles.compactSegmentsRow]}>
            {segments.map((segment) => {
              const isFull = segment.fillPct >= 100;
              const isPartial = segment.fillPct > 0 && segment.fillPct < 100;

              return (
                <View
                  key={segment.key}
                  style={[
                    styles.segmentTrack,
                    segment.startsNewBlock && styles.segmentBlockStart,
                    segment.isActive && { borderWidth: 1, borderColor: theme.primaryIndicator },
                    {
                      height: segmentHeight,
                      borderRadius: segmentRadius,
                      backgroundColor: isFull ? theme.oliveIndicator : theme.borderStrong,
                    },
                  ]}
                >
                  {isPartial && (
                    <View
                      style={[
                        styles.segmentPartialFill,
                        {
                          width: `${segment.fillPct}%`,
                          minWidth: segmentHeight,
                          borderRadius: segmentRadius,
                          backgroundColor: theme.oliveIndicator,
                        },
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>

          {statusSubtextNl ? (
            <Text style={[styles.statusSubtext, { color: theme.textSecondary }]}>
              {statusSubtextNl}
            </Text>
          ) : null}
        </View>
      </View>
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
  },
  inner: {
    flex: 1,
    justifyContent: "space-between",
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    columnGap: 6,
    rowGap: 2,
  },
  phaseTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    minWidth: 0,
  },
  rightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
    paddingTop: 1,
  },
  chapterCount: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
    fontVariant: [...TABULAR_NUMS],
  },
  bodyArea: {
    justifyContent: "center",
    gap: 8,
  },
  compactBodyArea: {
    minHeight: 38,
  },
  segmentsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  compactSegmentsRow: {
    gap: 4,
  },
  segmentTrack: {
    flex: 1,
    overflow: "hidden",
  },
  segmentBlockStart: {
    marginLeft: 6,
  },
  segmentPartialFill: {
    height: "100%",
  },
  statusSubtext: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 16,
  },
});
