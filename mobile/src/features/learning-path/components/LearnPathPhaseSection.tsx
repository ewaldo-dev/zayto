import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Award, Check, ChevronDown, ChevronUp, Lock } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { ChapterStoryProgress, LessonWithProgress } from "../../../core/db/repositories";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { ChapterLockInfo, PhaseProgressSummary } from "../../../engine/learningProgress";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import { shouldCollapsePhaseByDefault } from "../engine/learnPathLayoutModel";
import {
  buildChapterNodeModel,
  buildCollapsedPhaseAccessibilityLabel,
  buildCollapsedPhaseScoreText,
  resolvePhaseLockedForDisplay,
} from "../engine/learnPathPhaseModel";
import { ActivePathCard } from "./ActivePathCard";
import { buildPhaseExamActiveCardModel } from "./activePathCardModel";
import { LearnPathChapterNode } from "./LearnPathChapterNode";

interface LearnPathPhaseSectionProps {
  phaseSummary: PhaseProgressSummary;
  chapterLocks: Record<string, ChapterLockInfo>;
  activeLessonId: string | null;
  activePhaseExamKey: string | null;
  isScriptGateActive: boolean;
  completedStories: Record<string, ChapterStoryProgress>;
  onTapChapter: (lesson: LessonWithProgress) => void;
  onTapChapterStory: (
    story: ChapterStoryDefinition,
    isUnlocked: boolean,
    anchorTitleNl: string
  ) => void;
  onTapPhaseExam: (
    phaseExamKey: string,
    isPhaseExamUnlocked: boolean,
    lockMessageNl: string | null,
    needsRemediation: boolean,
    lastPhaseLessonId: string
  ) => void;
  onMeasurePhaseLayout?: (phaseId: number, y: number) => void;
  onMeasureActiveRow?: (phaseId: number, y: number, height: number) => void;
}

/**
 * Renders a single curriculum phase on the Learning Path rail.
 * Completed phases collapse by default into a compact summary row and expand on tap.
 * Passed chapter rows use compressed spacing and softer contrast so the active card stands out.
 */
export const LearnPathPhaseSection: React.FC<LearnPathPhaseSectionProps> = ({
  phaseSummary,
  chapterLocks,
  activeLessonId,
  activePhaseExamKey,
  isScriptGateActive,
  completedStories,
  onTapChapter,
  onTapChapterStory,
  onTapPhaseExam,
  onMeasurePhaseLayout,
  onMeasureActiveRow,
}) => {
  const theme = useSuryoyeTheme();
  const {
    phase,
    lessons: phaseLessons,
    passedChapters,
    totalChapters,
    phaseExamKey,
    phaseExamPassed: phasePassed,
    phaseExamNeedsRemediation,
    phaseExamBestScore,
    allChaptersPassed,
    isPhaseUnlocked,
    isPhaseExamUnlocked,
    phaseExamLockMessageNl,
  } = phaseSummary;

  const displayPhaseNum = getDisplayPhaseNumber(phase.id);
  const isPhaseLockedForDisplay = resolvePhaseLockedForDisplay(
    phase.id,
    isPhaseUnlocked,
    isScriptGateActive
  );
  const isPhaseExamActive = activePhaseExamKey === phaseExamKey;
  const lastPhaseLessonId = phaseLessons[phaseLessons.length - 1]?.id ?? "";

  const isCollapsedByDefault = shouldCollapsePhaseByDefault(
    phaseSummary,
    activeLessonId,
    activePhaseExamKey
  );
  const [manualExpanded, setManualExpanded] = useState(false);
  const isExpanded = !isCollapsedByDefault || manualExpanded;

  if (!isExpanded) {
    const scoreText = buildCollapsedPhaseScoreText(
      passedChapters,
      totalChapters,
      phaseExamBestScore
    );
    return (
      <View
        style={styles.collapsedPhaseWrap}
        onLayout={(e) => onMeasurePhaseLayout?.(phase.id, e.nativeEvent.layout.y)}
      >
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setManualExpanded(true);
          }}
          accessible
          accessibilityRole="button"
          accessibilityLabel={buildCollapsedPhaseAccessibilityLabel(
            displayPhaseNum,
            phase.title,
            scoreText
          )}
          style={({ pressed }) => [
            styles.collapsedPhaseRow,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View style={[styles.nodeCompactDone, { backgroundColor: theme.olive }]}>
            <Check size={11} color={theme.onOlive} strokeWidth={3} />
          </View>
          <View style={styles.collapsedPhaseTextWrap}>
            <Text style={[styles.collapsedPhaseTitle, { color: theme.textPrimary }]}>
              Fase {displayPhaseNum}: {phase.title}
            </Text>
            <Text style={[styles.collapsedPhaseMeta, { color: theme.oliveText }]}>{scoreText}</Text>
          </View>
          <ChevronDown size={15} color={theme.textMuted} />
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={styles.phaseSection}
      onLayout={(e) => onMeasurePhaseLayout?.(phase.id, e.nativeEvent.layout.y)}
    >
      <View style={styles.phaseLabelRow}>
        <Text style={[styles.phaseLabel, { color: theme.textMuted }]}>
          FASE {displayPhaseNum}: {phase.title.toUpperCase()}
        </Text>
        {isPhaseLockedForDisplay && (
          <View style={[styles.phaseLockedBadge, { backgroundColor: theme.surface }]}>
            <Lock size={10} color={theme.textMuted} />
            <Text style={[styles.phaseLockedBadgeText, { color: theme.textMuted }]}>
              Vergrendeld
            </Text>
          </View>
        )}
        {isCollapsedByDefault && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setManualExpanded(false);
            }}
            hitSlop={8}
            style={styles.collapsePhaseBtn}
          >
            <Text style={[styles.collapsePhaseText, { color: theme.textSecondary }]}>
              Inklappen
            </Text>
            <ChevronUp size={13} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      {phaseLessons.map((lesson, idx) => (
        <LearnPathChapterNode
          key={lesson.id}
          model={buildChapterNodeModel({
            lesson,
            lockInfo: chapterLocks[lesson.id],
            isFirst: idx === 0,
            activeLessonId,
            completedStories,
          })}
          phaseId={phase.id}
          onTapChapter={onTapChapter}
          onTapChapterStory={onTapChapterStory}
          onMeasureActiveRow={onMeasureActiveRow}
        />
      ))}

      <View
        style={styles.stopRow}
        onLayout={
          isPhaseExamActive
            ? (e) =>
                onMeasureActiveRow?.(phase.id, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
            : undefined
        }
      >
        <View style={styles.railCol}>
          <View
            style={[
              styles.railHalf,
              {
                backgroundColor: allChaptersPassed ? theme.olive : theme.border,
                opacity: phasePassed ? 0.55 : 1,
              },
            ]}
          />
          {isPhaseExamActive ? (
            <View style={[styles.nodeActiveRing, { backgroundColor: theme.goldSoft }]}>
              <View style={[styles.nodeActiveDot, { backgroundColor: theme.saffron }]}>
                <Award size={13} color={theme.onSaffron} />
              </View>
            </View>
          ) : (
            <View
              style={[
                phasePassed ? styles.nodeCompactDone : styles.nodeSmall,
                {
                  backgroundColor: phasePassed
                    ? theme.olive
                    : allChaptersPassed
                      ? theme.saffron
                      : theme.background,
                  borderColor: phasePassed
                    ? theme.olive
                    : allChaptersPassed
                      ? theme.saffronIndicator
                      : theme.border,
                },
              ]}
            >
              <Award
                size={phasePassed ? 11 : 13}
                color={
                  phasePassed
                    ? theme.onOlive
                    : allChaptersPassed
                      ? theme.onSaffron
                      : theme.textMuted
                }
              />
            </View>
          )}
          <View style={[styles.railHalf, { backgroundColor: "transparent" }]} />
        </View>

        <View style={[styles.contentCol, phasePassed && styles.contentColCompact]}>
          {isPhaseExamActive ? (
            <ActivePathCard
              model={buildPhaseExamActiveCardModel({
                displayPhaseNum,
                phaseTitle: phase.title,
                needsRemediation: phaseExamNeedsRemediation,
              })}
              onPress={() =>
                onTapPhaseExam(
                  phaseExamKey,
                  isPhaseExamUnlocked,
                  phaseExamLockMessageNl,
                  phaseExamNeedsRemediation,
                  lastPhaseLessonId
                )
              }
            />
          ) : (
            <Pressable
              onPress={() =>
                onTapPhaseExam(
                  phaseExamKey,
                  isPhaseExamUnlocked,
                  phaseExamLockMessageNl,
                  phaseExamNeedsRemediation,
                  lastPhaseLessonId
                )
              }
              style={({ pressed }) => [
                phasePassed ? styles.passedRow : styles.phaseExamRow,
                { opacity: pressed ? 0.65 : isPhaseExamUnlocked ? 1 : 0.65 },
              ]}
            >
              <Text
                style={[
                  phasePassed ? styles.passedTitle : styles.phaseExamTitle,
                  {
                    color: phasePassed
                      ? theme.oliveText
                      : allChaptersPassed && isPhaseUnlocked
                        ? theme.textPrimary
                        : theme.textMuted,
                  },
                ]}
              >
                Fasetoets {displayPhaseNum}: {phase.title}
              </Text>

              {phasePassed ? (
                <Text style={[styles.tagCompact, { color: theme.oliveText }]}>
                  {phaseExamBestScore ?? 100}%
                </Text>
              ) : isPhaseExamUnlocked ? (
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
  collapsedPhaseWrap: {
    marginBottom: 10,
  },
  collapsedPhaseRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 9,
  },
  collapsedPhaseTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  collapsedPhaseTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
  },
  collapsedPhaseMeta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 15,
  },
  phaseSection: {
    marginBottom: 18,
  },
  phaseLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
    paddingLeft: 4,
  },
  phaseLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.2,
    flexShrink: 1,
    minWidth: 0,
  },
  phaseLockedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  phaseLockedBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.4,
  },
  collapsePhaseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginLeft: "auto",
  },
  collapsePhaseText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  stopRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  railCol: {
    width: 34,
    alignItems: "center",
    marginRight: 12,
  },
  railHalf: {
    width: 2,
    flex: 1,
  },
  nodeCompactDone: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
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
  contentCol: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 5,
  },
  contentColCompact: {
    paddingVertical: 2,
  },
  passedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingRight: 6,
  },
  passedTitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    flex: 1,
  },
  tag: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    marginLeft: 8,
  },
  tagCompact: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    marginLeft: 8,
    opacity: 0.85,
  },
  phaseExamRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    paddingRight: 6,
  },
  phaseExamTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    flex: 1,
  },
  phaseLockedMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginLeft: 8,
  },
  phaseMetaTag: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
