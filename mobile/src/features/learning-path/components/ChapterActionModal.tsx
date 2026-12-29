import React, { useMemo } from "react";
import { BookOpen, ClipboardCheck, PenTool, RefreshCw } from "lucide-react-native";
import { LessonWithProgress } from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { getShortLessonTitle } from "../../../engine/learningPathMeta";
import { useSuryoyeTheme } from "../../../theme/colors";
import { mapChapterWordsToSheetItems } from "../engine/learningPathActionModel";
import { type LearningPathActionItem, LearningPathActionSheet } from "./LearningPathActionSheet";

interface ChapterActionModalProps {
  chapter: LessonWithProgress | null;
  wordListMode: boolean;
  chapterWords: WordRow[];
  writableWordCount?: number;
  chapterStoryTitleNl?: string | null;
  onClose: () => void;
  onRefresh: (lessonId: string) => void;
  onStartWriting?: (lessonId: string) => void;
  onRetakeExam: (lessonId: string) => void;
  onOpenWordList: () => void;
  onOpenChapterStory?: () => void;
}

export const ChapterActionModal: React.FC<ChapterActionModalProps> = ({
  chapter,
  wordListMode,
  chapterWords,
  writableWordCount = 0,
  chapterStoryTitleNl = null,
  onClose,
  onRefresh,
  onStartWriting,
  onRetakeExam,
  onOpenWordList,
  onOpenChapterStory,
}) => {
  const theme = useSuryoyeTheme();
  const listItems = useMemo(() => mapChapterWordsToSheetItems(chapterWords), [chapterWords]);

  if (!chapter) return null;

  const shortTitle = getShortLessonTitle(chapter.orderIndex, chapter.titleNl);

  const actions: LearningPathActionItem[] = [
    {
      key: "refresh",
      icon: <RefreshCw size={20} color={theme.primaryText} />,
      title: "Snel opfrissen",
      subtitle: "8 vragen zonder intro-kaarten",
      onPress: () => onRefresh(chapter.id),
    },
  ];

  if (writableWordCount > 0 && onStartWriting) {
    actions.push({
      key: "write",
      icon: <PenTool size={20} color={theme.primaryText} />,
      title: `Schrijftraining (${writableWordCount} ${writableWordCount === 1 ? "woord" : "woorden"})`,
      subtitle: "Overtekenen, naschrijven en vrij schrijven",
      onPress: () => onStartWriting(chapter.id),
    });
  }

  actions.push(
    {
      key: "retake-exam",
      icon: <ClipboardCheck size={20} color={theme.oliveText} />,
      title: "Hoofdstuktoets opnieuw",
      subtitle:
        chapter.bestExamScore !== null
          ? `Huidig record: ${chapter.bestExamScore}%`
          : "12 vragen, verbeter je score",
      onPress: () => onRetakeExam(chapter.id),
    },
    {
      key: "word-list",
      icon: <BookOpen size={20} color={theme.textSecondary} />,
      title: "Woordenlijst van dit hoofdstuk",
      subtitle: `Bekijk alle ${chapter.totalWords} woorden met audio`,
      onPress: onOpenWordList,
    }
  );

  if (chapterStoryTitleNl && onOpenChapterStory) {
    actions.push({
      key: "chapter-story",
      icon: <BookOpen size={20} color={theme.primaryText} />,
      title: `Hoofdstukverhaal: ${chapterStoryTitleNl}`,
      subtitle: "Begeleid luisteren, meelezen en 2 begripsvragen",
      onPress: onOpenChapterStory,
    });
  }

  return (
    <LearningPathActionSheet
      visible
      onClose={onClose}
      listMode={wordListMode}
      header={{
        title: shortTitle,
        subtitle: `Hoofdstuk ${chapter.orderIndex} (${chapter.totalWords} woorden)`,
        scoreLabel: chapter.bestExamScore !== null ? `Record ${chapter.bestExamScore}%` : undefined,
      }}
      actions={actions}
      list={{
        title: `Woordenlijst: ${shortTitle}`,
        items: listItems,
        testID: "chapter-word-list",
        onPlayAudio: (item) =>
          suraytAudio.playPronunciation(item.id, item.audioUrl, 1.0, item.audioAltUrl),
      }}
    />
  );
};
