import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AlertTriangle, Clock, X } from "lucide-react-native";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { SmoothProgressBar } from "../../../components/suryoye-ui/SmoothProgressBar";
import { formatClockDuration } from "../../../engine/timeFormat";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";

export interface ExamTopBarProps {
  title: string;
  currentQuestion: number;
  totalQuestions: number;
  remainingSec: number;
  leaveWarnings?: number;
  lowTimeThresholdSec?: number;
  progressFillColor?: string;
  onAbort: () => void;
  abortAccessibilityLabel?: string;
  bordered?: boolean;
}

/**
 * Two-tier top bar shared by script, chapter, and phase exams.
 * Keeps the 44x44pt close button, SmoothProgressBar, optional Strike 1 pill,
 * and timer Pill on row 1, and gives the exam title full wrapping width beside
 * the counter on row 2 so titles never truncate at 320px or large font sizes.
 */
export const ExamTopBar: React.FC<ExamTopBarProps> = ({
  title,
  currentQuestion,
  totalQuestions,
  remainingSec,
  leaveWarnings = 0,
  lowTimeThresholdSec = 30,
  progressFillColor,
  onAbort,
  abortAccessibilityLabel = "Toets afbreken",
  bordered = true,
}) => {
  const theme = useSuryoyeTheme();
  const safeTotal = totalQuestions > 0 ? totalQuestions : 0;
  const safeCurrent = safeTotal > 0 ? Math.max(1, Math.min(currentQuestion, safeTotal)) : 0;
  const progressPct = safeTotal > 0 ? Math.round((safeCurrent / safeTotal) * 100) : 0;
  const isLowTime = remainingSec <= lowTimeThresholdSec;
  const clampedWarnings = Math.min(Math.max(0, leaveWarnings), 2);

  return (
    <View
      style={[
        styles.topBar,
        bordered && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: theme.border,
        },
      ]}
    >
      <View style={styles.inner}>
        <View style={styles.navRow}>
          <Pressable
            onPress={onAbort}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.65 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel={abortAccessibilityLabel}
          >
            <X size={22} color={theme.textPrimary} />
          </Pressable>

          <SmoothProgressBar
            progressPct={progressPct}
            trackColor={theme.surface}
            fillColor={progressFillColor ?? theme.primary}
            height={7}
          />

          {clampedWarnings > 0 && (
            <Pill
              testID="exam-strike-pill"
              label={`${clampedWarnings}/2`}
              tone="error"
              size="sm"
              selectable={false}
              leadingIcon={<AlertTriangle size={12} color={theme.errorText} />}
              accessibilityLabel={`Waarschuwing ${clampedWarnings} van 2`}
              style={styles.fixedPill}
              textStyle={styles.tabularText}
            />
          )}

          <Pill
            testID="exam-timer-pill"
            label={formatClockDuration(remainingSec)}
            tone={isLowTime ? "error" : "neutral"}
            bordered
            size="sm"
            selectable={false}
            leadingIcon={
              <Clock size={13} color={isLowTime ? theme.errorText : theme.textSecondary} />
            }
            style={styles.fixedPill}
            textStyle={[
              styles.tabularText,
              { color: isLowTime ? theme.errorText : theme.textPrimary },
            ]}
          />
        </View>

        <View style={styles.metaRow}>
          <Text selectable={false} style={[styles.metaTitle, { color: theme.textPrimary }]}>
            {title}
          </Text>
          {safeTotal > 0 && (
            <Text selectable={false} style={[styles.metaCount, { color: theme.textSecondary }]}>
              {safeCurrent}/{safeTotal}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
  },
  inner: {
    ...centeredContentStyle,
    gap: 4,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    marginLeft: -10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  fixedPill: {
    flexShrink: 0,
    gap: 4,
  },
  tabularText: {
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    flexWrap: "wrap",
    columnGap: 10,
    rowGap: 2,
  },
  metaTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
  },
  metaCount: {
    flexShrink: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 18,
    fontVariant: ["tabular-nums"],
  },
});
