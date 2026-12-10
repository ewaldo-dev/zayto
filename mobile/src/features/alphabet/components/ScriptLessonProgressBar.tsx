import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Mic } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { ScriptLessonStep } from "../engine/scriptCurriculum";

interface ScriptLessonProgressBarProps {
  steps: readonly ScriptLessonStep[];
  currentIndex: number;
  phaseLabelNl: string;
}

/**
 * Segmented lesson progress bar showing upcoming speaking moments ahead of time
 * so pronunciation prompts never appear as a surprise.
 */
export const ScriptLessonProgressBar: React.FC<ScriptLessonProgressBarProps> = ({
  steps,
  currentIndex,
  phaseLabelNl,
}) => {
  const theme = useSuryoyeTheme();
  const total = Math.max(1, steps.length);
  const progressPct = Math.round(((currentIndex + 1) / total) * 100);

  return (
    <View style={styles.wrap}>
      <View style={styles.metaRow}>
        <Text style={[styles.phaseText, { color: theme.primary }]}>
          {phaseLabelNl.toUpperCase()}
        </Text>
        <Text style={[styles.stepCountText, { color: theme.textMuted }]}>
          {Math.min(currentIndex + 1, total)}/{total}
        </Text>
      </View>

      <View
        style={styles.segmentsRow}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: progressPct }}
      >
        {steps.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const isSpeak = step.kind === "speak";
          const bgColor = isCurrent
            ? isSpeak
              ? theme.olive
              : theme.primary
            : isCompleted
              ? theme.primarySoft
              : isSpeak
                ? theme.goldSoft
                : theme.border;

          return (
            <View
              key={`${step.kind}_${idx}`}
              style={[
                styles.segment,
                {
                  backgroundColor: bgColor,
                  borderColor: isSpeak && !isCompleted ? theme.saffron : "transparent",
                  borderWidth: isSpeak && !isCompleted && !isCurrent ? 1 : 0,
                },
              ]}
            >
              {isSpeak && isCurrent && <Mic size={7} color="#FFFFFF" strokeWidth={2.5} />}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    gap: 4,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  phaseText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  stepCountText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 10,
  },
  segmentsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 9,
  },
  segment: {
    flex: 1,
    height: 7,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
});
