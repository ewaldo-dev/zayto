import React from "react";
import { ClipboardCheck, Lock } from "lucide-react-native";
import { describeLessonStart } from "../../../engine/lessonStartModel";
import type { PhaseChapter } from "../../../engine/learningProgress";
import { useSuryoyeTheme } from "../../../theme/colors";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import { ChapterNodeModel, resolveRailConnectors } from "../engine/learnPathPhaseModel";
import { ActivePathCard } from "./ActivePathCard";
import { buildChapterActiveCardModel } from "./activePathCardModel";
import { ChapterStoryPathRow } from "./ChapterStoryPathRow";
import { PathRailNodeProps, PathStopRow } from "./PathRailNode";
import { PathRow, PathRowTag } from "./PathRow";

interface LearnPathChapterNodeProps {
  model: ChapterNodeModel;
  phaseId: number;
  onTapChapter: (lesson: PhaseChapter) => void;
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
    statusNoteNl,
    isSkipped,
    isBeforeStart,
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

  const { isStarted, headStartNl } = describeLessonStart(lesson);

  const { topConnector, bottomConnector } = resolveRailConnectors({
    isFirst,
    isPassed,
    isCurrentOrReady: isCurrent || isReadyForExam,
  });

  const rail: PathRailNodeProps = isPassed
    ? {
        variant: "done",
        topConnector,
        bottomConnector,
      }
    : isCurrent
      ? {
          variant: "active",
          tone: isNeedsRemediation ? "terracotta" : "primary",
          label: String(lesson.orderIndex),
          icon: isNeedsRemediation ? (
            <Lock size={12} color={theme.onTerracotta} />
          ) : isReadyForExam ? (
            <ClipboardCheck size={13} color={theme.onPrimary} />
          ) : undefined,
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
            variant: isNeedsRemediation ? "remediation" : isReadyForExam ? "ready" : "idle",
            label: String(lesson.orderIndex),
            topConnector,
            bottomConnector,
          };

  // The score of known words would look like a chapter that waits for the learner.
  const showsProgress = !isLocked && !isPassed && !isSkipped && !isBeforeStart && isStarted;

  const trailing =
    isPassed && lesson.bestExamScore !== null ? (
      <PathRowTag label={`${lesson.bestExamScore}%`} tone="olive" compact />
    ) : !isLocked && isNeedsRemediation ? (
      <PathRowTag label="Fouten" tone="terracotta" />
    ) : !isLocked && isReadyForExam ? (
      <PathRowTag label="Toets" tone="primary" />
    ) : showsProgress ? (
      <PathRowTag label={`${lesson.progressPercent}%`} tone="primary" />
    ) : undefined;

  return (
    <>
      <PathStopRow
        rail={rail}
        compact={isPassed}
        onLayout={
          isCurrent
            ? (e) =>
                onMeasureActiveRow?.(phaseId, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
            : undefined
        }
      >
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
              headStartNl,
              isReadyForExam,
              isNeedsRemediation,
            })}
            onPress={() => onTapChapter(lesson)}
          />
        ) : (
          <PathRow
            title={shortTitle}
            subtitle={statusNoteNl}
            titleTone={isLocked || isPassed ? "muted" : isSkipped ? "secondary" : "primary"}
            titleSize={isPassed ? "md" : "lg"}
            density={isPassed ? "compact" : "default"}
            dimmed={isLocked}
            trailing={trailing}
            onPress={() => onTapChapter(lesson)}
          />
        )}
      </PathStopRow>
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
