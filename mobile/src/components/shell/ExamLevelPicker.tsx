import { StyleSheet, Text, View } from "react-native";
import { SheetOptionRow, StarCluster, type StarClusterProps } from "@suryoye-ui";
import {
  EXAM_LEVELS,
  type ExamLevel,
  formatRequiredCorrectNl,
  getExamLevelSummaryNl,
} from "@/core/config/examLevelOptions";
import { CHAPTER_EXAM_QUESTION_COUNT } from "@/engine/examEngine";
import { useSuryoyeTheme } from "@/theme/colors";
import { SURAYT_FONTS } from "@/theme/typography";

interface ExamLevelPickerProps {
  value: ExamLevel;
  /** Size of the exam at hand; without it a chapter exam is the example. */
  questionCount?: number;
  onChange: (level: ExamLevel) => void;
}

const STARS: Readonly<Record<ExamLevel, StarClusterProps["stars"]>> = {
  lenient: 1,
  normal: 2,
  strict: 3,
};

/** Radio rows for the pass mark, the same wherever the learner can choose it. */
export function ExamLevelPicker({ value, questionCount, onChange }: ExamLevelPickerProps) {
  const theme = useSuryoyeTheme();
  const total = questionCount ?? CHAPTER_EXAM_QUESTION_COUNT;

  return (
    <View style={styles.list}>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {EXAM_LEVELS.map((level) => (
          <SheetOptionRow
            key={level}
            icon={<StarCluster stars={STARS[level]} selected={value === level} />}
            title={getExamLevelSummaryNl(level)}
            subtitle={formatRequiredCorrectNl(level, total)}
            selected={value === level}
            accessibilityRole="radio"
            onPress={() => onChange(level)}
          />
        ))}
      </View>
      {questionCount === undefined ? (
        <Text style={[styles.example, { color: theme.textSecondary }]}>
          {`Voorbeeld: een hoofdstuktoets van ${total} vragen.`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { width: "100%", gap: 8 },
  example: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12.5, lineHeight: 18 },
});
