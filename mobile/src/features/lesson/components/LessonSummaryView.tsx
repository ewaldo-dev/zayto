import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, Award, ClipboardCheck, RotateCcw, Sparkles } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { LessonCompletionResolution } from "../model/lessonCompletionModel";

interface LessonSummaryViewProps {
  resolution: LessonCompletionResolution;
  wordCount: number;
  accuracy: number;
  sessionXp: number;
  isTransitioning?: boolean;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
}

export const LessonSummaryView: React.FC<LessonSummaryViewProps> = ({
  resolution,
  wordCount,
  accuracy,
  sessionXp,
  isTransitioning = false,
  onPrimaryAction,
  onSecondaryAction,
}) => {
  const theme = useSuryoyeTheme();
  const { primaryAction, secondaryAction } = resolution;

  const isSaffron = primaryAction.tone === "saffron";
  const isOlive = primaryAction.tone === "olive";
  const primaryBg = isSaffron ? theme.saffron : isOlive ? theme.olive : theme.primary;
  const primaryInk = isSaffron ? theme.onSaffron : isOlive ? theme.onOlive : theme.onPrimary;

  const badgeBg =
    primaryAction.kind === "start_remediation"
      ? theme.primarySoft
      : isSaffron
        ? theme.goldSoft
        : theme.oliveSoft;

  const renderBadgeIcon = () => {
    if (primaryAction.kind === "start_exam") {
      return <ClipboardCheck size={38} color={theme.oliveText} />;
    }
    if (primaryAction.kind === "go_to_learn_path" && isOlive) {
      return <Award size={38} color={theme.oliveText} />;
    }
    if (primaryAction.kind === "start_remediation") {
      return <RotateCcw size={36} color={theme.primaryText} />;
    }
    if (primaryAction.kind === "resume_exam") {
      return <ClipboardCheck size={38} color={theme.saffronText} />;
    }
    return <Sparkles size={38} color={theme.oliveText} />;
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.completeWrapper}>
        <View style={[styles.completeBadge, { backgroundColor: badgeBg }]}>
          {renderBadgeIcon()}
        </View>

        <Text style={[styles.completeTitle, { color: theme.textPrimary }]}>
          {resolution.titleNl}
        </Text>
        <Text style={[styles.completeSub, { color: theme.textSecondary }]}>
          {resolution.subtitleNl}
        </Text>

        {resolution.showStats && (
          <View style={styles.summaryRow}>
            <View
              style={[
                styles.summaryBox,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.summaryNum, { color: theme.oliveText }]}>{wordCount}</Text>
              <Text style={[styles.summaryLbl, { color: theme.textSecondary }]}>Woorden</Text>
            </View>

            <View
              style={[
                styles.summaryBox,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.summaryNum, { color: theme.primaryText }]}>{accuracy}%</Text>
              <Text style={[styles.summaryLbl, { color: theme.textSecondary }]}>Goed</Text>
            </View>

            <View
              style={[
                styles.summaryBox,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.summaryNum, { color: theme.saffronText }]}>+{sessionXp}</Text>
              <Text style={[styles.summaryLbl, { color: theme.textSecondary }]}>XP</Text>
            </View>
          </View>
        )}

        <View style={styles.completeActions}>
          <Pressable
            onPress={onPrimaryAction}
            disabled={isTransitioning}
            accessibilityRole="button"
            accessibilityLabel={primaryAction.labelNl}
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: primaryBg,
                opacity: isTransitioning ? 0.7 : pressed ? 0.88 : 1,
              },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: primaryInk }]}>
              {primaryAction.labelNl}
            </Text>
            <ArrowRight size={18} color={primaryInk} />
          </Pressable>

          {secondaryAction && (
            <Pressable
              onPress={onSecondaryAction}
              disabled={isTransitioning}
              accessibilityRole="button"
              accessibilityLabel={secondaryAction.labelNl}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  opacity: isTransitioning ? 0.7 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
                {secondaryAction.labelNl}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  completeWrapper: {
    flex: 1,
    ...centeredContentStyle,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  completeBadge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  completeTitle: { fontFamily: "NotoSans-Bold", fontSize: 26, textAlign: "center" },
  completeSub: {
    fontFamily: "NotoSans-Regular",
    fontSize: 14,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
  },
  summaryRow: { flexDirection: "row", gap: 10, width: "100%", marginBottom: 28 },
  summaryBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 16,
    alignItems: "center",
  },
  summaryNum: { fontFamily: "NotoSans-Bold", fontSize: 22 },
  summaryLbl: { fontFamily: "NotoSans-Regular", fontSize: 12, marginTop: 2 },
  completeActions: { width: "100%", gap: 10 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  primaryBtnText: { fontFamily: "NotoSans-Bold", color: "#FFFFFF", fontSize: 16 },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  secondaryBtnText: { fontFamily: "NotoSans-Bold", fontSize: 15 },
});
