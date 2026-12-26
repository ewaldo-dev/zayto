import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { Award, BookOpen, Check, ChevronRight, ChevronUp, Lock } from "lucide-react-native";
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
 * Mirrors Part 2+ structure: S1..S5 nodes with round metadata, locks, and closing Fasetoets 1.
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

        const topLineColor = isFirst ? "transparent" : isPassed ? theme.oliveText : theme.border;
        const bottomLineColor = isPassed ? theme.oliveText : theme.border;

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

        return (
          <View
            key={item.lesson.id}
            style={styles.nodeRow}
            onLayout={
              isActive
                ? (e) =>
                    onMeasureActiveInPart?.(1, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
                : undefined
            }
          >
            <View style={styles.railCol}>
              <View style={[styles.railHalf, { backgroundColor: topLineColor }]} />
              {isActive ? (
                <View style={[styles.nodeActiveRing, { backgroundColor: theme.primarySoft }]}>
                  <View style={[styles.nodeActiveDot, { backgroundColor: theme.primary }]}>
                    <Text style={[styles.nodeActiveNum, { color: theme.onPrimary }]}>
                      S{item.lesson.order}
                    </Text>
                  </View>
                </View>
              ) : isPassed ? (
                <View style={[styles.nodeDone, { backgroundColor: theme.olive }]}>
                  <Check size={13} color={theme.onOlive} strokeWidth={3} />
                </View>
              ) : (
                <View
                  style={[
                    styles.nodeIdle,
                    {
                      backgroundColor: isLocked ? theme.surface : theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  {isLocked ? (
                    <Lock size={11} color={theme.textMuted} />
                  ) : (
                    <Text style={[styles.nodeIdleNum, { color: theme.textMuted }]}>
                      S{item.lesson.order}
                    </Text>
                  )}
                </View>
              )}
              <View style={[styles.railHalf, { backgroundColor: bottomLineColor }]} />
            </View>

            <View style={styles.contentCol}>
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
                <Pressable
                  onPress={handlePressRow}
                  style={({ pressed }) => [
                    styles.plainRow,
                    { opacity: pressed ? 0.65 : isLocked ? 0.65 : 1 },
                  ]}
                >
                  <View style={styles.plainTextWrap}>
                    <Text
                      style={[
                        styles.plainTitle,
                        {
                          color: isLocked
                            ? theme.textMuted
                            : isPassed
                              ? theme.textSecondary
                              : theme.textPrimary,
                        },
                      ]}
                    >
                      {item.lesson.dashboardTitleNl}
                    </Text>
                    <Text style={[styles.plainSub, { color: theme.textMuted }]}>
                      {item.lesson.roundMetaNl}
                    </Text>
                  </View>

                  {isPassed ? (
                    <Text style={[styles.tag, { color: theme.oliveText }]}>
                      {item.bestScore ?? 100}%
                    </Text>
                  ) : !isLocked && item.bestScore !== null ? (
                    <Text style={[styles.tag, { color: theme.primaryText }]}>
                      {item.bestScore}%
                    </Text>
                  ) : !isLocked ? (
                    <ChevronRight size={16} color={theme.textMuted} />
                  ) : null}
                </Pressable>
              )}
            </View>
          </View>
        );
      })}

      {/* Closing Phase 1 Exam Row (Fasetoets 1: Het schrift) matching Part 2+ Phase Exams */}
      <View
        style={styles.nodeRow}
        onLayout={
          isPhaseExamActive && showActiveHighlight
            ? (e) => onMeasureActiveInPart?.(1, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
            : undefined
        }
      >
        <View style={styles.railCol}>
          <View
            style={[
              styles.railHalf,
              { backgroundColor: summary.isCompleted ? theme.olive : theme.border },
            ]}
          />
          {isPhaseExamActive && showActiveHighlight ? (
            <View
              style={[
                styles.nodeActiveRing,
                {
                  backgroundColor: summary.phaseExamNeedsRemediation
                    ? theme.terracottaSoft
                    : theme.goldSoft,
                },
              ]}
            >
              <View
                style={[
                  styles.nodeActiveDot,
                  {
                    backgroundColor: summary.phaseExamNeedsRemediation
                      ? theme.terracotta
                      : theme.saffron,
                  },
                ]}
              >
                {summary.phaseExamNeedsRemediation ? (
                  <Lock size={12} color={theme.onTerracotta} />
                ) : (
                  <Award size={13} color={theme.onSaffron} />
                )}
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.nodeIdle,
                {
                  backgroundColor: summary.phaseExamPassed
                    ? theme.olive
                    : summary.isPhaseExamUnlocked
                      ? theme.saffron
                      : theme.background,
                  borderColor: summary.phaseExamPassed
                    ? theme.olive
                    : summary.isPhaseExamUnlocked
                      ? theme.saffronIndicator
                      : theme.border,
                },
              ]}
            >
              <Award
                size={13}
                color={
                  summary.phaseExamPassed
                    ? theme.onOlive
                    : summary.isPhaseExamUnlocked
                      ? theme.onSaffron
                      : theme.textMuted
                }
              />
            </View>
          )}
          <View style={[styles.railHalf, { backgroundColor: "transparent" }]} />
        </View>

        <View style={styles.contentCol}>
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
            <Pressable
              onPress={handleTapPhaseExam}
              style={({ pressed }) => [
                styles.plainRow,
                { opacity: pressed ? 0.65 : summary.isPhaseExamUnlocked ? 1 : 0.65 },
              ]}
            >
              <Text
                style={[
                  styles.plainTitle,
                  {
                    color: summary.phaseExamPassed
                      ? theme.oliveText
                      : summary.isPhaseExamUnlocked
                        ? theme.textPrimary
                        : theme.textMuted,
                  },
                ]}
              >
                Fasetoets 1: Het schrift
              </Text>
              {summary.phaseExamPassed ? (
                <Text style={[styles.tag, { color: theme.oliveText }]}>
                  {summary.phaseExamBestScore ?? 100}%
                </Text>
              ) : summary.phaseExamNeedsRemediation ? (
                <Text style={[styles.tag, { color: theme.terracottaText }]}>Fouten</Text>
              ) : summary.isPhaseExamUnlocked ? (
                <Text style={[styles.tag, { color: theme.primaryText }]}>Start</Text>
              ) : (
                <View style={styles.phaseLockedMeta}>
                  <Lock size={11} color={theme.textMuted} />
                  <Text style={[styles.phaseMetaTag, { color: theme.textMuted }]}>20 vragen</Text>
                </View>
              )}
            </Pressable>
          )}
        </View>
      </View>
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
  placementStripText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, flex: 1 },
  placementStripLink: { fontFamily: SURAYT_FONTS.latinBold },
  nodeRow: { flexDirection: "row", alignItems: "stretch" },
  railCol: { width: 34, alignItems: "center", marginRight: 12 },
  railHalf: { flex: 1, width: 2 },
  nodeDone: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeIdle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeIdleNum: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10 },
  nodeActiveRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeActiveDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeActiveNum: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10 },
  contentCol: { flex: 1, justifyContent: "center", paddingVertical: 4 },
  plainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    paddingVertical: 8,
    paddingRight: 6,
    gap: 8,
  },
  plainTextWrap: { flex: 1 },
  plainTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  plainSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11, marginTop: 1 },
  tag: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12, marginLeft: 8 },
  phaseLockedMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  phaseMetaTag: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
});
