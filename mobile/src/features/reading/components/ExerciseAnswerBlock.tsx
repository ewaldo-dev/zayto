import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { NoticeBox } from "@suryoye-ui";
import type { ExerciseRowItem, ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { hasExerciseAnswer } from "../model/readingExerciseModel";

interface ExerciseAnswerBlockProps {
  row: ExerciseRowItem;
  scriptMode: ReadingScriptMode;
  showAllNl: boolean;
  /** `example` is the untitled, neutral worked answer of a grammar exercise. */
  variant?: "answer" | "example";
  title?: string;
}

/**
 * Answer key for one reading exercise row: labelled answer fields, or the plain
 * Latin/Serto answer, followed by the Dutch answer. Renders nothing when the active
 * script mode leaves no answer to show. Serto is never passed through
 * `cleanSertoDisplay`: bracketed verb stems and alternative answers are content.
 */
export const ExerciseAnswerBlock: React.FC<ExerciseAnswerBlockProps> = ({
  row,
  scriptMode,
  showAllNl,
  variant = "answer",
  title = "Antwoord",
}) => {
  const theme = useSuryoyeTheme();
  if (!hasExerciseAnswer(row, scriptMode, showAllNl)) return null;

  const showLatin = scriptMode === "both" || scriptMode === "latin";
  const showSerto = scriptMode === "both" || scriptMode === "serto";
  const isExample = variant === "example";
  const hasFields = Boolean(row.answerFields?.length);
  const visibleFields = (row.answerFields ?? []).filter(
    (field) =>
      (showLatin && field.latin) || (showSerto && field.serto) || (showAllNl && field.noteNl)
  );

  return (
    <NoticeBox
      tone={isExample ? "neutral" : "success"}
      title={isExample ? undefined : title}
      testID="exercise-answer-block"
    >
      <View style={styles.lines}>
        {visibleFields.map((field, idx) => (
          <View key={`${field.labelNl}_${idx}`} style={styles.field}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
              {field.labelNl}:
            </Text>
            {showLatin && Boolean(field.latin) && (
              <Text style={[styles.latin, { color: theme.textPrimary }]}>{field.latin}</Text>
            )}
            {showSerto && Boolean(field.serto) && (
              <Text style={[styles.serto, { color: theme.textPrimary }]}>
                {padSertoText(field.serto)}
              </Text>
            )}
            {showAllNl && Boolean(field.noteNl) && (
              <Text style={[styles.note, { color: theme.textSecondary }]}>({field.noteNl})</Text>
            )}
          </View>
        ))}
        {!hasFields && showLatin && Boolean(row.answerLat) && (
          <Text style={[styles.latin, { color: theme.textPrimary }]}>{row.answerLat}</Text>
        )}
        {!hasFields && showSerto && Boolean(row.answerSerto) && (
          <Text style={[styles.serto, { color: theme.textPrimary }]}>
            {padSertoText(row.answerSerto)}
          </Text>
        )}
        {Boolean(row.answerNl) && (
          <Text style={[styles.answerNl, { color: theme.textPrimary }]}>{row.answerNl}</Text>
        )}
      </View>
    </NoticeBox>
  );
};

const styles = StyleSheet.create({
  lines: { gap: 6 },
  field: { gap: 2 },
  fieldLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  latin: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, lineHeight: 20 },
  serto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  note: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17 },
  answerNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5, lineHeight: 20 },
});
