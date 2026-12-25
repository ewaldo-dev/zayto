import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, ClipboardCheck, Lock } from "lucide-react-native";
import type { LessonWithProgress } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import type { ChapterNodeModel } from "../engine/learnPathPhaseModel";
import { ActivePathCard } from "./ActivePathCard";
import { buildChapterActiveCardModel } from "./activePathCardModel";
import { ChapterStoryPathRow } from "./ChapterStoryPathRow";

interface LearnPathChapterNodeProps {
  model: ChapterNodeModel;
  phaseId: number;
  onTapChapter: (lesson: LessonWithProgress) => void;
  onTapChapterStory: (
    story: ChapterStoryDefinition,
    isUnlocked: boolean,
    anchorTitleNl: string
  ) => void;
  onMeasureActiveRow?: (phaseId: number, y: number, height: number) => void;
}

/**
 * Renders one chapter stop on the phase rail (rail node plus content row), followed by
 * the chapter story row when a story is anchored after this lesson.
 * Passed chapters use compressed spacing and softer contrast so the active card stands out.
 */
export const LearnPathChapterNode: React.FC<LearnPathChapterNodeProps> = ({
  model,
  phaseId,
  onTapChapter,
  onTapChapterStory,
  onMeasureActiveRow,
}) => {
  const theme = useSuryoyeTheme();
  const {
    lesson,
    shortTitle,
    roundMeta,
    isLocked,
    isPassed,
    isNeedsRemediation,
    isReadyForExam,
    isCurrent,
    isFirst,
    anchoredStory,
    anchoredStoryState,
    anchoredStoryProgress,
  } = model;

  return (
    <>
      <View
        style={styles.stopRow}
        onLayout={
          isCurrent
            ? (e) =>
                onMeasureActiveRow?.(phaseId, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
            : undefined
        }
      >
        <View style={styles.railCol}>
          <View
            style={[
              styles.railHalf,
              {
                backgroundColor: isFirst
                  ? "transparent"
                  : isPassed || isCurrent || isReadyForExam
                    ? theme.olive
                    : theme.border,
                opacity: isPassed ? 0.55 : 1,
              },
            ]}
          />
          {isPassed ? (
            <View style={[styles.nodeCompactDone, { backgroundColor: theme.olive }]}>
              <Check size={11} color={theme.onOlive} strokeWidth={3} />
            </View>
          ) : isCurrent ? (
            <View
              style={[
                styles.nodeActiveRing,
                {
                  backgroundColor: isNeedsRemediation ? theme.terracottaSoft : theme.primarySoft,
                },
              ]}
            >
              <View
                style={[
                  styles.nodeActiveDot,
                  {
                    backgroundColor: isNeedsRemediation ? theme.terracotta : theme.primary,
                  },
                ]}
              >
                {isNeedsRemediation ? (
                  <Lock size={12} color={theme.onTerracotta} />
                ) : isReadyForExam ? (
                  <ClipboardCheck size={13} color={theme.onPrimary} />
                ) : (
                  <Text style={[styles.nodeActiveNum, { color: theme.onPrimary }]}>
                    {lesson.orderIndex}
                  </Text>
                )}
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.nodeSmall,
                {
                  backgroundColor: isLocked ? theme.surface : theme.background,
                  borderColor: isLocked
                    ? theme.border
                    : isNeedsRemediation
                      ? theme.terracotta
                      : isReadyForExam
                        ? theme.primary
                        : theme.border,
                },
              ]}
            >
              {isLocked ? (
                <Lock size={11} color={theme.textMuted} />
              ) : (
                <Text
                  style={[
                    styles.nodeUpcomingNum,
                    {
                      color: isNeedsRemediation
                        ? theme.terracottaText
                        : isReadyForExam
                          ? theme.primaryText
                          : theme.textMuted,
                    },
                  ]}
                >
                  {lesson.orderIndex}
                </Text>
              )}
            </View>
          )}
          <View
            style={[
              styles.railHalf,
              {
                backgroundColor: isPassed ? theme.olive : theme.border,
                opacity: isPassed ? 0.55 : 1,
              },
            ]}
          />
        </View>

        <View style={[styles.contentCol, isPassed && styles.contentColCompact]}>
          {isCurrent ? (
            <ActivePathCard
              model={buildChapterActiveCardModel({
                orderIndex: lesson.orderIndex,
                shortTitle,
                titleSuraytSerto: lesson.titleSuraytSerto,
                titleSuraytLat: lesson.titleSuraytLat,
                learnedWords: lesson.learnedWords,
                totalWords: lesson.totalWords,
                progressPercent: lesson.progressPercent,
                roundMeta,
                isReadyForExam,
                isNeedsRemediation,
              })}
              onPress={() => onTapChapter(lesson)}
            />
          ) : (
            <Pressable
              onPress={() => onTapChapter(lesson)}
              style={({ pressed }) => [
                isPassed ? styles.passedRow : styles.plainRow,
                { opacity: pressed ? 0.65 : isLocked ? 0.65 : 1 },
              ]}
            >
              <Text
                style={[
                  isPassed ? styles.passedTitle : styles.plainTitle,
                  {
                    color: isLocked
                      ? theme.textMuted
                      : isPassed
                        ? theme.textMuted
                        : theme.textPrimary,
                  },
                ]}
              >
                {shortTitle}
              </Text>

              {isPassed && lesson.bestExamScore !== null && (
                <Text style={[styles.tagCompact, { color: theme.oliveText }]}>
                  {lesson.bestExamScore}%
                </Text>
              )}
              {!isLocked && isNeedsRemediation && (
                <Text style={[styles.tag, { color: theme.terracottaText }]}>Fouten</Text>
              )}
              {!isLocked && !isNeedsRemediation && isReadyForExam && (
                <Text style={[styles.tag, { color: theme.primaryText }]}>Toets</Text>
              )}
              {!isLocked && !isPassed && !isReadyForExam && lesson.learnedWords > 0 && (
                <Text style={[styles.tag, { color: theme.primaryText }]}>
                  {lesson.progressPercent}%
                </Text>
              )}
            </Pressable>
          )}
        </View>
      </View>
      {anchoredStory && anchoredStoryState && (
        <ChapterStoryPathRow
          story={anchoredStory}
          state={anchoredStoryState}
          progress={anchoredStoryProgress}
          onPress={() =>
            onTapChapterStory(anchoredStory, anchoredStoryState !== "locked", shortTitle)
          }
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({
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
  nodeUpcomingNum: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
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
  nodeActiveNum: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  contentCol: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 5,
  },
  contentColCompact: {
    paddingVertical: 2,
  },
  plainRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingVertical: 11,
    paddingRight: 6,
    gap: 8,
  },
  passedRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingRight: 6,
    gap: 8,
  },
  plainTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 20,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  passedTitle: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 19,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  tag: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 20,
    flexShrink: 0,
  },
  tagCompact: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 19,
    opacity: 0.85,
    flexShrink: 0,
  },
});
