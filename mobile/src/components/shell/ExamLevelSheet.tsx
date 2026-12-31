import { NoticeBox, OptionSheet } from "@suryoye-ui";
import {
  EXAM_LEVEL_HINT_NL,
  EXAM_LEVEL_SAVE_FAILED_NL,
  EXAM_LEVEL_TITLE_NL,
  type ExamLevel,
} from "@/core/config/examLevelOptions";
import { ExamLevelPicker } from "./ExamLevelPicker";

interface ExamLevelSheetProps {
  visible: boolean;
  value: ExamLevel;
  /** Size of the exam the learner just did; without it a chapter exam is the example. */
  questionCount?: number;
  saveFailed: boolean;
  onSelect: (level: ExamLevel) => void;
  onClose: () => void;
}

/** Sheet to change the pass mark, for Settings and a failed result. */
export function ExamLevelSheet({
  visible,
  value,
  questionCount,
  saveFailed,
  onSelect,
  onClose,
}: ExamLevelSheetProps) {
  return (
    <OptionSheet
      visible={visible}
      title={EXAM_LEVEL_TITLE_NL}
      hint={EXAM_LEVEL_HINT_NL}
      onClose={onClose}
    >
      <ExamLevelPicker value={value} questionCount={questionCount} onChange={onSelect} />
      {saveFailed ? (
        <NoticeBox tone="warning" live>
          {EXAM_LEVEL_SAVE_FAILED_NL}
        </NoticeBox>
      ) : null}
    </OptionSheet>
  );
}
