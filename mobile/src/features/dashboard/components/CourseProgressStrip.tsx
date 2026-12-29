import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Award, BookOpen, ChevronRight } from "lucide-react-native";
import { Pill, PressableScale } from "@suryoye-ui";
import { formatMilestoneProximityNl } from "../../../core/progress/goalGradientModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { LearningProgressSnapshot } from "../../../engine/learningProgress";

interface CourseProgressStripProps {
  progress: LearningProgressSnapshot;
  onPress: () => void;
}

export const CourseProgressStrip: React.FC<CourseProgressStripProps> = ({ progress, onPress }) => {
  const theme = useSuryoyeTheme();

  if (progress.isScriptGateActive && progress.scriptPhase) {
    const scriptPhase = progress.scriptPhase;
    const scriptProximityNl = formatMilestoneProximityNl(
      scriptPhase.completedCount,
      scriptPhase.totalCount,
      "les",
      "lessen",
      "Fasetoets 1"
    );
    return (
      <PressableScale
        onPress={onPress}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Fase 1: Het schrift, ${scriptPhase.completedCount} van ${scriptPhase.totalCount} lessen behaald`}
        borderRadius={12}
        showPressTint
        activeScale={0.985}
        style={styles.container}
      >
        <View style={styles.topRow}>
          <Text style={[styles.phaseTitle, { color: theme.textPrimary }]}>Fase 1: Het schrift</Text>

          <View style={styles.rightMeta}>
            <Text style={[styles.chapterCount, { color: theme.textSecondary }]}>
              {scriptPhase.completedCount}/{scriptPhase.totalCount}
            </Text>
            <ChevronRight size={14} color={theme.textMuted} />
          </View>
        </View>

        <View style={styles.segmentsRow}>
          {scriptPhase.lessons.map((item) => {
            const isCompleted = item.state === "completed";
            const isActive = item.state === "active";
            const isInProgress = item.state === "in_progress";

            return (
              <View
                key={item.lesson.id}
                style={[
                  styles.segmentTrack,
                  {
                    backgroundColor: isCompleted
                      ? theme.railCompleted
                      : isActive
                        ? theme.primarySoft
                        : theme.borderStrong,
                    borderWidth: isActive ? 1.5 : 0,
                    borderColor: isActive ? theme.primaryText : "transparent",
                  },
                ]}
              >
                {isInProgress && (
                  <View
                    style={[
                      styles.segmentPartialFill,
                      {
                        width: "50%",
                        backgroundColor: theme.primaryText,
                      },
                    ]}
                  />
                )}
              </View>
            );
          })}

          <View
            style={[
              styles.phaseNode,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
              },
            ]}
          >
            <BookOpen size={11} color={theme.textSecondary} />
          </View>
        </View>
        {scriptProximityNl ? (
          <Text style={[styles.proximityHint, { color: theme.primaryText }]}>
            {scriptProximityNl}
          </Text>
        ) : null}
      </PressableScale>
    );
  }

  const currentPhase = progress.currentPhase;

  if (!currentPhase || progress.totalChaptersCount === 0) {
    return null;
  }

  const displayPhaseNumber = getDisplayPhaseNumber(currentPhase.phase.id);
  const phaseExamPassed = currentPhase.phaseExamPassed;
  const phaseExamReady = currentPhase.isPhaseExamReady;
  const phaseProximityNl = phaseExamPassed
    ? undefined
    : formatMilestoneProximityNl(
        currentPhase.passedChapters,
        currentPhase.totalChapters,
        "hoofdstuk",
        "hoofdstukken",
        `Fasetoets ${displayPhaseNumber}`
      );

  const pendingExamLabel =
    progress.pendingExamsCount === 1 ? "Toets klaar" : `${progress.pendingExamsCount} toetsen`;
  const pendingExamA11y =
    progress.pendingExamsCount > 0
      ? progress.pendingExamsCount === 1
        ? ", 1 toets staat klaar"
        : `, ${progress.pendingExamsCount} toetsen staan klaar`
      : "";

  return (
    <PressableScale
      onPress={onPress}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Fase ${displayPhaseNumber}: ${currentPhase.phase.title}, ${currentPhase.passedChapters} van ${currentPhase.totalChapters} hoofdstukken gehaald${pendingExamA11y}`}
      borderRadius={12}
      showPressTint
      activeScale={0.985}
      style={styles.container}
    >
      <View style={styles.topRow}>
        <Text style={[styles.phaseTitle, { color: theme.textPrimary }]}>
          Fase {displayPhaseNumber}: {currentPhase.phase.title}
        </Text>

        <View style={styles.rightMeta}>
          <Text style={[styles.chapterCount, { color: theme.textSecondary }]}>
            {currentPhase.passedChapters}/{currentPhase.totalChapters}
          </Text>
          <ChevronRight size={14} color={theme.textMuted} />
        </View>
      </View>

      {progress.pendingExamsCount > 0 && (
        <View style={styles.badgeRow}>
          <Pill size="xs" tone="primary" label={pendingExamLabel} />
        </View>
      )}

      <View style={styles.segmentsRow}>
        {currentPhase.lessons.map((lesson) => {
          const isPassed = lesson.chapterState === "passed";
          const isExamPending =
            lesson.chapterState === "ready_for_exam" || lesson.chapterState === "needs_remediation";
          const isInProgress = lesson.chapterState === "in_progress";

          return (
            <View
              key={lesson.id}
              style={[
                styles.segmentTrack,
                {
                  backgroundColor: isPassed
                    ? theme.railCompleted
                    : isExamPending
                      ? theme.primaryText
                      : theme.borderStrong,
                },
              ]}
            >
              {isInProgress && (
                <View
                  style={[
                    styles.segmentPartialFill,
                    {
                      width: `${Math.max(12, lesson.progressPercent)}%`,
                      backgroundColor: theme.primaryText,
                    },
                  ]}
                />
              )}
            </View>
          );
        })}

        <View
          style={[
            styles.phaseNode,
            {
              backgroundColor: phaseExamPassed
                ? theme.olive
                : phaseExamReady
                  ? theme.saffron
                  : theme.surface,
              borderColor: phaseExamPassed
                ? theme.olive
                : phaseExamReady
                  ? theme.saffronIndicator
                  : theme.borderStrong,
            },
          ]}
        >
          <Award
            size={11}
            color={
              phaseExamPassed
                ? theme.onOlive
                : phaseExamReady
                  ? theme.onSaffron
                  : theme.textSecondary
            }
          />
        </View>
      </View>
      {phaseProximityNl ? (
        <Text
          style={[
            styles.proximityHint,
            { color: phaseExamReady ? theme.oliveText : theme.primaryText },
          ]}
        >
          {phaseProximityNl}
        </Text>
      ) : null}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "transparent",
    borderRadius: 12,
    overflow: "hidden",
    minHeight: 44,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
    gap: 8,
  },
  phaseTitle: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    minWidth: 0,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: -2,
    marginBottom: 8,
  },
  rightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
    paddingTop: 1,
  },
  chapterCount: {
    fontFamily: "NotoSans-Bold",
    fontSize: 12,
  },
  segmentsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  segmentTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
  },
  segmentPartialFill: {
    height: "100%",
    borderRadius: 999,
  },
  phaseNode: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  proximityHint: {
    fontFamily: "NotoSans-Bold",
    fontSize: 12,
    lineHeight: 16,
    marginTop: 8,
  },
});
