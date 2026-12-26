import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { WRITING_STAGES } from "../hooks/useWritingController";
import { WritingStage } from "../model/writingTypes";

interface WritingStageStepperProps {
  activeStage: WritingStage;
  completedStages: ReadonlySet<WritingStage>;
  onSelectStage: (stage: WritingStage) => void;
}

/**
 * Connected 3-step horizontal progression bar (Overtekenen -> Naschrijven -> Vrij).
 * Replaces narrow inline pills so labels never truncate on compact phone widths.
 */
export const WritingStageStepper: React.FC<WritingStageStepperProps> = ({
  activeStage,
  completedStages,
  onSelectStage,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.container} accessibilityRole="tablist">
      {WRITING_STAGES.map((item, idx) => {
        const isActive = activeStage === item.key;
        const isDone = completedStages.has(item.key);
        const isFirst = idx === 0;
        const isLast = idx === WRITING_STAGES.length - 1;
        const prevCompleted = !isFirst && completedStages.has(WRITING_STAGES[idx - 1].key);

        const circleBg = isActive ? theme.primary : isDone ? theme.success : theme.surfaceElevated;
        const labelColor = isActive
          ? theme.primaryText
          : isDone
            ? theme.successText
            : theme.textSecondary;

        return (
          <Pressable
            key={item.key}
            onPress={() => onSelectStage(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`Stap ${item.stepNumber}: ${item.labelNl}${isDone ? " (voltooid)" : ""}`}
            style={({ pressed }) => [styles.stepColumn, pressed && styles.stepPressed]}
          >
            <View style={styles.nodeRow}>
              <View
                style={[
                  styles.connector,
                  {
                    backgroundColor: isFirst
                      ? "transparent"
                      : prevCompleted
                        ? theme.success
                        : theme.border,
                  },
                ]}
              />

              <View
                style={[
                  styles.nodeHalo,
                  { backgroundColor: isActive ? theme.primarySoft : "transparent" },
                ]}
              >
                <View
                  style={[
                    styles.nodeCircle,
                    {
                      backgroundColor: circleBg,
                      borderColor: isActive || isDone ? "transparent" : theme.border,
                      borderWidth: isActive || isDone ? 0 : 1.5,
                    },
                  ]}
                >
                  {isDone ? (
                    <Check size={14} color={theme.onSuccess} strokeWidth={2.75} />
                  ) : (
                    <Text
                      style={[
                        styles.stepNumber,
                        { color: isActive ? theme.onPrimary : theme.textMuted },
                      ]}
                    >
                      {item.stepNumber}
                    </Text>
                  )}
                </View>
              </View>

              <View
                style={[
                  styles.connector,
                  {
                    backgroundColor: isLast ? "transparent" : isDone ? theme.success : theme.border,
                  },
                ]}
              />
            </View>

            <Text
              style={[
                styles.stepLabel,
                {
                  color: labelColor,
                  fontFamily:
                    isActive || isDone ? SURAYT_FONTS.latinBold : SURAYT_FONTS.latinRegular,
                },
              ]}
              numberOfLines={1}
            >
              {item.labelNl}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 2,
  },
  stepColumn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 2,
  },
  stepPressed: {
    opacity: 0.78,
  },
  nodeRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    height: 36,
  },
  connector: {
    flex: 1,
    height: 2,
  },
  nodeHalo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumber: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  stepLabel: {
    marginTop: 4,
    fontSize: 12,
    textAlign: "center",
    paddingHorizontal: 2,
  },
});
