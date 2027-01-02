import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { containsSyriacScript, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { getAnswerOptionVisualState } from "../model/answerOptionVisualState";

export interface QuizOptionItem {
  id: string;
  wordId?: string;
  labelPrimary: string;
  /** Small line under the label, such as the number and gender of a form. */
  labelSecondary?: string;
  isCorrect: boolean;
}

interface QuizOptionListProps {
  options: QuizOptionItem[];
  isAnswered?: boolean;
  selectedOptionId?: string | null;
  examMode?: boolean;
  onSelect: (option: QuizOptionItem) => void;
}

export const QuizOptionList: React.FC<QuizOptionListProps> = ({
  options,
  isAnswered = false,
  selectedOptionId = null,
  examMode = false,
  onSelect,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.optionsList}>
      {options.map((opt, index) => {
        const isSelected = selectedOptionId === opt.id;
        const isDisabled = !examMode && isAnswered;
        const visual = getAnswerOptionVisualState(theme, {
          isAnswered,
          isSelected,
          isCorrect: opt.isCorrect,
          examMode,
        });

        const isSyriac = containsSyriacScript(opt.labelPrimary);

        return (
          <Pressable
            key={opt.id}
            testID={`quiz-option-${index}`}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled, selected: isSelected }}
            onPress={() => onSelect(opt)}
            style={({ pressed }) => [
              styles.optionBtn,
              examMode && styles.optionBtnExam,
              {
                backgroundColor: visual.backgroundColor,
                borderColor: visual.borderColor,
                borderWidth: visual.isHighlighted ? 2 : 1.2,
                opacity: (!isAnswered || examMode) && pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={styles.optionLabels}>
              <Text
                selectable={!examMode}
                style={[
                  isSyriac ? styles.optionTextSerto : styles.optionText,
                  examMode && styles.optionTextCenter,
                  { color: visual.textColor },
                ]}
              >
                {isSyriac ? padSertoText(cleanSertoDisplay(opt.labelPrimary)) : opt.labelPrimary}
              </Text>
              {opt.labelSecondary && (
                <Text style={[styles.optionDetail, { color: visual.textColor }]}>
                  {opt.labelSecondary}
                </Text>
              )}
            </View>

            {visual.kind === "correct" && visual.iconColor && (
              <View style={styles.iconSlot}>
                <CheckCircle2 size={20} color={visual.iconColor} />
              </View>
            )}
            {visual.kind === "wrong" && visual.iconColor && (
              <View style={styles.iconSlot}>
                <XCircle size={20} color={visual.iconColor} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  optionsList: { gap: 10 },
  optionBtn: {
    minHeight: 54,
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  optionBtnExam: {
    justifyContent: "center",
    paddingVertical: 16,
  },
  optionLabels: {
    flex: 1,
    minWidth: 0,
  },
  optionText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    lineHeight: 22,
    flexShrink: 1,
    minWidth: 0,
  },
  optionDetail: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  optionTextCenter: {
    textAlign: "center",
  },
  optionTextSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 24,
    lineHeight: 38,
    writingDirection: "rtl",
    includeFontPadding: true,
    paddingHorizontal: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  iconSlot: {
    flexShrink: 0,
  },
});
