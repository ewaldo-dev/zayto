import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Award, BookOpen, ChevronRight, ChevronUp, Lock } from "lucide-react-native";
import {
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { ActivePathCard } from "./ActivePathCard";
import { CompletedPartAnchorCard } from "./CompletedPartAnchorCard";
import {
  buildPhaseExamActiveCardModel,
  buildScriptLessonActiveCardModel,
} from "./activePathCardModel";
import {
  ScriptLessonId,
  ScriptLessonStatusItem,
  ScriptPhaseSummary,
} from "../../alphabet/engine/scriptCurriculum";
import { PathRailNodeProps, PathStopRow } from "./PathRailNode";
import { PathExamLockedMeta, PathRow, PathRowTag } from "./PathRow";

interface LearnPathScriptPhaseProps {
  summary: ScriptPhaseSummary;
  showActiveHighlight: boolean;
  isPhaseExamActive: boolean;
  scriptLearnedCount: number;
  scriptTotalCount: number;
  onOpenScriptLesson: (lessonId: ScriptLessonId) => void;
  onOpenCompletedLesson: (item: ScriptLessonStatusItem) => void;
  onOpenPhaseExam: () => void;
  onOpenRemediation: () => void;
  onOpenPlacement: () => void;
  onOpenAlphabetReference: () => void;
  onMeasurePartLayout?: (partNumber: 1, y: number) => void;
  onMeasureActiveInPart?: (partNumber: 1, yRelativeToPart: number, height: number) => void;
}

/**
 * Roadmap section for Part 1 (Het Schrift / Fase 1) on the Learning Path.
 * Mirrors Part 2+ structure: S1..S6 nodes with round metadata, locks, and closing Fasetoets 1.
 * Transitions to a permanent "Schrift-fundament" anchor card only after Fasetoets 1 is passed.
 */
export const LearnPathScriptPhase: React.FC<LearnPathScriptPhaseProps> = ({
  summary,
  showActiveHighlight,
  isPhaseExamActive,
  scriptLearnedCount,
  scriptTotalCount,
  onOpenScriptLesson,
  onOpenCompletedLesson,
  onOpenPhaseExam,
  onOpenRemediation,
  onOpenPlacement,
  onOpenAlphabetReference,
  onMeasurePartLayout,
  onMeasureActiveInPart,
}) => {
  const theme = useSuryoyeTheme();
  const isAnchorByDefault = summary.isPhaseFullyPassed;
  const [manualExpanded, setManualExpanded] = useState(false);

  const isExpanded = !isAnchorByDefault || manualExpanded;

  if (!isExpanded) {
    const scoreMeta = summary.isSkipped
      ? summary.phaseExamBestScore !== null
        ? `Schrift aangetoond (${summary.phaseExamBestScore}%)`
        : "Schrift aangetoond"
      : summary.phaseExamPassed
        ? `Fasetoets 1: ${summary.phaseExamBestScore ?? 100}%`
        : "Schrift aangetoond";
    const learnedMeta =
      !summary.isSkipped && scriptTotalCount > 0
        ? `, ${scriptLearnedCount}/${scriptTotalCount} tekens geleerd`
        : "";

    return (
      <View onLayout={(e) => onMeasurePartLayout?.(1, e.nativeEvent.layout.y)}>
        <CompletedPartAnchorCard
          titleNl="Schrift-fundament (Deel 1)"
          subtitleNl={`${scoreMeta}${learnedMeta}`}
          onExpand={() => setManualExpanded(true)}
        />
      </View>
    );
  }

  const handleTapPhaseExam = () => {
    if (!summary.isPhaseExamUnlocked) {
      triggerNotificationHaptic("warning");
      Alert.alert(
        "Fasetoets 1 vergrendeld",
        `Rond eerst alle ${summary.totalCount} schriftlessen van Fase 1 af om Fasetoets 1 vrij te spelen.`
      );
      return;
    }
    if (summary.phaseExamNeedsRemediation) {
      onOpenRemediation();
      return;
    }
    onOpenPhaseExam();
  };

  const examTopConnector: PathRailNodeProps["topConnector"] = summary.isCompleted
    ? "completed"
    : "default";

  const examRail: PathRailNodeProps =
    isPhaseExamActive && showActiveHighlight
      ? {
          variant: "active",
          tone: summary.phaseExamNeedsRemediation ? "terracotta" : "saffron",
          icon: summary.phaseExamNeedsRemediation ? (
            <Lock size={12} color={theme.onTerracotta} />
          ) : (
            <Award size={13} color={theme.onSaffron} />
          ),
          topConnector: examTopConnector,
          bottomConnector: "hidden",
        }
      : summary.phaseExamPassed
        ? {
            variant: "done",
            icon: <Award size={11} color={theme.onOlive} />,
            topConnector: examTopConnector,
            bottomConnector: "hidden",
          }
        : summary.isPhaseExamUnlocked
          ? {
              variant: "examReady",
              icon: <Award size={13} color={theme.onSaffron} />,
              topConnector: examTopConnector,
              bottomConnector: "hidden",
            }
          : {
              variant: "idle",
              icon: <Award size={13} color={theme.textMuted} />,
              topConnector: examTopConnector,
              bottomConnector: "hidden",
            };

  const examTrailing = summary.phaseExamPassed ? (
    <PathRowTag label={`${summary.phaseExamBestScore ?? 100}%`} tone="olive" />
  ) : summary.phaseExamNeedsRemediation ? (
    <PathRowTag label="Fouten" tone="terracotta" />
  ) : summary.isPhaseExamUnlocked ? (
    <PathRowTag label="Start" tone="primary" />
  ) : (
    <PathExamLockedMeta />
  );

  return (
    <View
      style={styles.sectionWrap}
      onLayout={(e) => onMeasurePartLayout?.(1, e.nativeEvent.layout.y)}
    >
      <View style={styles.headerBlock}>
        <Text style={[styles.partHeader, { color: theme.primaryText }]}>DEEL 1: HET SCHRIFT</Text>
        <View style={styles.phaseHeaderRow}>
          <Text style={[styles.phaseLabel, { color: theme.textMuted }]}>
            FASE 1: LETTERS & KLINKERS
          </Text>
          {isAnchorByDefault && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setManualExpanded(false);
              }}
              accessibilityRole="button"
              hitSlop={8}
              style={styles.collapseBtn}
            >
              <Text style={[styles.collapseBtnText, { color: theme.textSecondary }]}>
                Inklappen
              </Text>
              <ChevronUp size={14} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>

        {isAnchorByDefault && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onOpenAlphabetReference();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.placementStrip,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <BookOpen size={14} color={theme.primaryText} />
            <Text style={[styles.placementStripText, { color: theme.textPrimary }]}>
              Open alfabet en klinkers naslagwerk
            </Text>
            <ChevronRight size={15} color={theme.primaryText} />
          </Pressable>
        )}

        {summary.isPlacementRelevant && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onOpenPlacement();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.placementStrip,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.placementStripText, { color: theme.textSecondary }]}>
              Lees je al Serto?{" "}
              <Text style={[styles.placementStripLink, { color: theme.primaryText }]}>
                Doe de plaatsingstoets (24 vragen)
              </Text>
            </Text>
            <ChevronRight size={15} color={theme.primaryText} />
          </Pressable>
        )}
      </View>

      {summary.lessons.map((item, idx) => {
        const isFirst = idx === 0;
        const isPassed = item.state === "completed";
        const isActive = showActiveHighlight && item.state === "active" && !isPhaseExamActive;
        const isLocked = item.isLocked;

        const topConnector: PathRailNodeProps["topConnector"] = isFirst
          ? "hidden"
          : isPassed
            ? "completed"
            : "default";
        const bottomConnector: PathRailNodeProps["bottomConnector"] = isPassed
          ? "completed"
          : "default";

        const rail: PathRailNodeProps = isActive
          ? {
              variant: "active",
              tone: "primary",
              label: `S${item.lesson.order}`,
              compactLabel: true,
              topConnector,
              bottomConnector,
            }
          : isPassed
            ? {
                variant: "done",
                topConnector,
                bottomConnector,
              }
            : isLocked
              ? {
                  variant: "locked",
                  topConnector,
                  bottomConnector,
                }
              : {
                  variant: "idle",
                  label: `S${item.lesson.order}`,
                  compactLabel: true,
                  topConnector,
                  bottomConnector,
                };

        const handlePressRow = () => {
          if (isLocked) {
            triggerNotificationHaptic("warning");
            Alert.alert(
              "Les vergrendeld",
              "Rond eerst de vorige schriftles af om deze stap vrij te spelen."
            );
            return;
          }
          if (isPassed) {
            triggerSelectionHaptic();
            onOpenCompletedLesson(item);
            return;
          }
          onOpenScriptLesson(item.lesson.id);
        };

        const trailing = isPassed ? (
          <PathRowTag label={`${item.bestScore ?? 100}%`} tone="olive" />
        ) : !isLocked && item.bestScore !== null ? (
          <PathRowTag label={`${item.bestScore}%`} tone="primary" />
        ) : !isLocked ? (
          <ChevronRight size={16} color={theme.textMuted} />
        ) : undefined;

        return (
          <PathStopRow
            key={item.lesson.id}
            rail={rail}
            onLayout={
              isActive
                ? (e) =>
                    onMeasureActiveInPart?.(1, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
                : undefined
            }
          >
            {isActive ? (
              <ActivePathCard
                model={buildScriptLessonActiveCardModel({
                  order: item.lesson.order,
                  dashboardTitleNl: item.lesson.dashboardTitleNl,
                  roundMetaNl: item.lesson.roundMetaNl,
                  sertoPreview: item.lesson.sertoPreview,
                })}
                onPress={handlePressRow}
              />
            ) : (
              <PathRow
                title={item.lesson.dashboardTitleNl}
                subtitle={item.lesson.roundMetaNl}
                titleTone={isLocked ? "muted" : isPassed ? "secondary" : "primary"}
                dimmed={isLocked}
                trailing={trailing}
                onPress={handlePressRow}
              />
            )}
          </PathStopRow>
        );
      })}

      {/* Closing Phase 1 Exam Row (Fasetoets 1: Het schrift) matching Part 2+ Phase Exams */}
      <PathStopRow
        rail={examRail}
        onLayout={
          isPhaseExamActive && showActiveHighlight
            ? (e) => onMeasureActiveInPart?.(1, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
            : undefined
        }
      >
        {isPhaseExamActive && showActiveHighlight ? (
          <ActivePathCard
            model={buildPhaseExamActiveCardModel({
              displayPhaseNum: 1,
              phaseTitle: "Het schrift",
              needsRemediation: summary.phaseExamNeedsRemediation,
              isScriptPhase: true,
            })}
            onPress={handleTapPhaseExam}
          />
        ) : (
          <PathRow
            title="Fasetoets 1: Het schrift"
            titleTone={
              summary.phaseExamPassed
                ? "olive"
                : summary.isPhaseExamUnlocked
                  ? "primary"
                  : "muted"
            }
            dimmed={!summary.isPhaseExamUnlocked}
            trailing={examTrailing}
            onPress={handleTapPhaseExam}
          />
        )}
      </PathStopRow>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionWrap: { marginBottom: 16 },
  headerBlock: { marginBottom: 8, gap: 4 },
  partHeader: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11, letterSpacing: 1.2 },
  phaseHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  phaseLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    flexShrink: 1,
    minWidth: 0,
  },
  collapseBtn: { flexDirection: "row", alignItems: "center", gap: 3 },
  collapseBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  placementStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 6,
    gap: 8,
  },
  placementStripText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  placementStripLink: { fontFamily: SURAYT_FONTS.latinBold },
});
