import React, { useMemo, useState } from "react";
import { Award, BookOpen, RefreshCw } from "lucide-react-native";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { ScriptLessonStatusItem } from "../../alphabet/engine/scriptCurriculum";
import {
  buildScriptLessonPreviewEntries,
  type LearningPathActionItem,
  mapScriptEntriesToSheetItems,
} from "../engine/learningPathActionModel";
import { LearningPathActionSheet } from "./LearningPathActionSheet";

interface ScriptLessonActionModalProps {
  item: ScriptLessonStatusItem | null;
  isPhaseExamUnlocked: boolean;
  onClose: () => void;
  onRepeatLesson: (lessonId: ScriptLessonStatusItem["lesson"]["id"]) => void;
  onOpenPhaseExam: () => void;
}

export const ScriptLessonActionModal: React.FC<ScriptLessonActionModalProps> = ({
  item,
  isPhaseExamUnlocked,
  onClose,
  onRepeatLesson,
  onOpenPhaseExam,
}) => {
  const theme = useSuryoyeTheme();
  const [listMode, setListMode] = useState(false);

  const entries = useMemo(() => buildScriptLessonPreviewEntries(item), [item]);
  const listItems = useMemo(() => mapScriptEntriesToSheetItems(entries), [entries]);

  const handleClose = () => {
    setListMode(false);
    onClose();
  };

  if (!item) return null;

  const actions: LearningPathActionItem[] = [
    {
      key: "repeat",
      icon: <RefreshCw size={20} color={theme.primaryText} />,
      title: "Schriftles herhalen",
      subtitle: "Oefen alle tekens en klanken opnieuw voor je SRS",
      onPress: () => {
        handleClose();
        onRepeatLesson(item.lesson.id);
      },
    },
    {
      key: "characters",
      icon: <BookOpen size={20} color={theme.oliveText} />,
      title: "Tekens & audio uit deze les",
      subtitle: `Bekijk alle ${entries.length} tekens met uitspraak`,
      haptic: true,
      onPress: () => setListMode(true),
    },
  ];

  if (isPhaseExamUnlocked) {
    actions.push({
      key: "phase-exam",
      icon: <Award size={20} color={theme.saffronText} />,
      title: "Fasetoets 1: Het schrift",
      subtitle: "20 vragen, test je volledige schriftbeheersing",
      onPress: () => {
        handleClose();
        onOpenPhaseExam();
      },
    });
  }

  return (
    <LearningPathActionSheet
      visible
      onClose={handleClose}
      listMode={listMode}
      onCloseList={() => setListMode(false)}
      header={{
        title: item.lesson.dashboardTitleNl,
        subtitle: `S${item.lesson.order}: ${item.lesson.roundMetaNl}`,
        scoreLabel: item.bestScore !== null ? `Beste ${item.bestScore}%` : undefined,
      }}
      actions={actions}
      list={{
        title: `Tekens: ${item.lesson.dashboardTitleNl}`,
        subtitle: "Tik op een teken om de uitspraak te horen",
        items: listItems,
        onPlayAudio: (entry) =>
          suraytAudio.playPronunciation(entry.id, entry.audioUrl, 1.0, entry.audioAltUrl),
      }}
    />
  );
};
