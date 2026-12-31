import { OptionSheet, OptionSheetSection, SheetOptionRow } from "@suryoye-ui";
import {
  EXAM_LEVEL_HINT_NL,
  EXAM_LEVEL_TITLE_NL,
  EXAM_LEVELS,
  type ExamLevel,
  formatRequiredCorrectNl,
  getExamLevelSummaryNl,
} from "@/core/config/examLevelOptions";
import { CHAPTER_EXAM_QUESTION_COUNT } from "@/engine/examEngine";

interface ExamLevelSheetProps {
  visible: boolean;
  value: ExamLevel;
  /** Size of the exam the learner just did; without it a chapter exam is the example. */
  questionCount?: number;
  onSelect: (level: ExamLevel) => void;
  onClose: () => void;
}

/** The one place to choose the pass mark, for onboarding, Settings, and a failed result. */
export function ExamLevelSheet({
  visible,
  value,
  questionCount,
  onSelect,
  onClose,
}: ExamLevelSheetProps) {
  const total = questionCount ?? CHAPTER_EXAM_QUESTION_COUNT;
  const exampleNl = ` Voorbeeld: een hoofdstuktoets van ${total} vragen.`;

  return (
    <OptionSheet
      visible={visible}
      title={EXAM_LEVEL_TITLE_NL}
      hint={`${EXAM_LEVEL_HINT_NL}${questionCount === undefined ? exampleNl : ""}`}
      onClose={onClose}
    >
      <OptionSheetSection>
        {EXAM_LEVELS.map((level) => (
          <SheetOptionRow
            key={level}
            title={getExamLevelSummaryNl(level)}
            subtitle={formatRequiredCorrectNl(level, total)}
            selected={value === level}
            accessibilityRole="radio"
            onPress={() => onSelect(level)}
          />
        ))}
      </OptionSheetSection>
    </OptionSheet>
  );
}
