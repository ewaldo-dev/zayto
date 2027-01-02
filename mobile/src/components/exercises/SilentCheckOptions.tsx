import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { getAnswerOptionVisualState } from "../../features/quiz/model/answerOptionVisualState";
import { useSuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";

export interface SilentCheckOptionItem {
  id: string;
  label: string;
  /** Small line under the label, such as the number and gender of a form. */
  detail?: string;
  isCorrect: boolean;
}

export interface SilentCheckOptionsProps {
  questionNl: string;
  options: readonly SilentCheckOptionItem[];
  selectedId: string | null;
  onSelect: (optionId: string) => void;
}

/**
 * Shared multiple-choice list used in silent speaking fallbacks.
 * Disables all options after the first pick and leaves the haptic to the caller.
 */
export const SilentCheckOptions: React.FC<SilentCheckOptionsProps> = ({
  questionNl,
  options,
  selectedId,
  onSelect,
}) => {
  const theme = useSuryoyeTheme();
  const showOutcome = selectedId !== null;

  return (
    <View style={styles.checkWrap}>
      <Text style={[styles.checkQuestion, { color: theme.textPrimary }]}>{questionNl}</Text>
      <View style={styles.checkOptions}>
        {options.map((opt) => {
          const isPicked = selectedId === opt.id;
          const visual = getAnswerOptionVisualState(theme, {
            isAnswered: showOutcome,
            isSelected: isPicked,
            isCorrect: opt.isCorrect,
            neutralSurface: "surface",
            keepNeutralText: true,
          });
          return (
            <Pressable
              key={opt.id}
              disabled={showOutcome}
              onPress={() => {
                if (!showOutcome) onSelect(opt.id);
              }}
              accessibilityRole="button"
              accessibilityState={{ disabled: showOutcome, selected: isPicked }}
              style={[
                styles.checkOpt,
                {
                  backgroundColor: visual.backgroundColor,
                  borderColor: visual.borderColor,
                },
              ]}
            >
              <View style={styles.checkOptLabels}>
                <Text style={[styles.checkOptText, { color: visual.textColor }]}>{opt.label}</Text>
                {opt.detail && (
                  <Text style={[styles.checkOptDetail, { color: visual.textColor }]}>
                    {opt.detail}
                  </Text>
                )}
              </View>
              {visual.kind === "correct" && visual.iconColor && (
                <View style={styles.iconSlot}>
                  <CheckCircle2 size={16} color={visual.iconColor} />
                </View>
              )}
              {visual.kind === "wrong" && visual.iconColor && (
                <View style={styles.iconSlot}>
                  <XCircle size={16} color={visual.iconColor} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  checkWrap: { gap: 8 },
  checkQuestion: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  checkOptions: { gap: 8 },
  checkOptLabels: { flex: 1, minWidth: 0 },
  checkOptDetail: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17 },
  checkOpt: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  checkOptText: {
    flex: 1,
    flexShrink: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  iconSlot: {
    flexShrink: 0,
  },
});
