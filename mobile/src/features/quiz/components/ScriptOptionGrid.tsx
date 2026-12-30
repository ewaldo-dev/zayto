import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { getAnswerOptionVisualState } from "../model/answerOptionVisualState";

export interface ScriptOptionItem {
  id: string;
  label: string;
  sublabel?: string;
  isSerto?: boolean;
}

export interface ScriptOptionGridProps {
  options: readonly ScriptOptionItem[];
  selectedId: string | null;
  correctOptionId?: string;
  examMode?: boolean;
  onSelect: (optionId: string) => void;
}

/**
 * Shared 2-column option grid for script/alphabet quizzes.
 * Preserves Serto typography padding/RTL and uses `getAnswerOptionVisualState`
 * so correctness is never leaked in `examMode`.
 */
export const ScriptOptionGrid: React.FC<ScriptOptionGridProps> = ({
  options,
  selectedId,
  correctOptionId,
  examMode = false,
  onSelect,
}) => {
  const theme = useSuryoyeTheme();
  const isAnswered = selectedId !== null;
  const isDisabled = !examMode && isAnswered;

  return (
    <View style={styles.optionsGrid}>
      {options.map((opt, index) => {
        const isSelected = selectedId === opt.id;
        const isCorrect = correctOptionId !== undefined && opt.id === correctOptionId;
        const visual = getAnswerOptionVisualState(theme, {
          isAnswered,
          isSelected,
          isCorrect,
          examMode,
          keepNeutralText: true,
        });

        return (
          <Pressable
            key={opt.id}
            testID={`script-option-${index}`}
            onPress={() => onSelect(opt.id)}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled, selected: isSelected }}
            style={({ pressed }) => [
              styles.optionCard,
              {
                backgroundColor: visual.backgroundColor,
                borderColor: visual.borderColor,
                opacity: pressed && !isDisabled ? 0.82 : 1,
              },
            ]}
          >
            <Text
              selectable={examMode ? false : undefined}
              style={[
                opt.isSerto ? styles.optionSerto : styles.optionLatin,
                { color: visual.textColor },
              ]}
            >
              {opt.isSerto ? padSertoText(opt.label) : opt.label}
            </Text>
            {Boolean(opt.sublabel) && (
              <Text
                selectable={examMode ? false : undefined}
                style={[styles.optionSub, { color: theme.textSecondary }]}
              >
                {opt.sublabel}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  optionsGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  optionCard: {
    width: "48.5%",
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 82,
  },
  optionSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 38,
    lineHeight: 59,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  optionLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    textAlign: "center",
  },
  optionSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 2,
    textAlign: "center",
  },
});
