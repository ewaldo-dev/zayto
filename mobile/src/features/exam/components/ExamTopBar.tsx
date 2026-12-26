import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AlertTriangle, Clock, X } from "lucide-react-native";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { SmoothProgressBar } from "../../../components/suryoye-ui/SmoothProgressBar";
import { formatClockDuration } from "../../../engine/timeFormat";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";
import { computeRemainingSec } from "../model/examSessionModel";

interface ExamTimerPillProps {
  startedAt: number;
  timeLimitSec: number;
  lowTimeThresholdSec: number;
  active: boolean;
}

const ExamTimerPill: React.FC<ExamTimerPillProps> = ({
  startedAt,
  timeLimitSec,
  lowTimeThresholdSec,
  active,
}) => {
  const theme = useSuryoyeTheme();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => {
      setTick((n) => n + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [active]);

  const remainingSec = computeRemainingSec(startedAt, timeLimitSec);
  const isLowTime = remainingSec <= lowTimeThresholdSec;

  return (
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
  );
};

export interface ExamTopBarProps {
  title: string;
  currentQuestion: number;
  totalQuestions: number;
  startedAt: number;
  timeLimitSec: number;
  active?: boolean;
  leaveWarnings?: number;
  lowTimeThresholdSec?: number;
  progressFillColor?: string;
  onAbort: () => void;
  abortAccessibilityLabel?: string;
}

/**
 * Two-tier top bar shared by script, chapter, and phase exams.
 * Isolates the 1s countdown inside `ExamTimerPill` so the surrounding screen
 * never re-renders every second, and gives the exam title full wrapping width.
 */
export const ExamTopBar: React.FC<ExamTopBarProps> = ({
  title,
  currentQuestion,
  totalQuestions,
  startedAt,
  timeLimitSec,
  active = true,
  leaveWarnings = 0,
  lowTimeThresholdSec = 30,
  progressFillColor,
  onAbort,
  abortAccessibilityLabel = "Toets afbreken",
}) => {
  const theme = useSuryoyeTheme();
  const safeTotal = totalQuestions > 0 ? totalQuestions : 0;
  const safeCurrent = safeTotal > 0 ? Math.max(1, Math.min(currentQuestion, safeTotal)) : 0;
  const progressPct = safeTotal > 0 ? Math.round((safeCurrent / safeTotal) * 100) : 0;
  const clampedWarnings = Math.min(Math.max(0, leaveWarnings), 2);

  return (
    <View
      style={[
        styles.topBar,
        {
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

          <ExamTimerPill
            startedAt={startedAt}
            timeLimitSec={timeLimitSec}
            lowTimeThresholdSec={lowTimeThresholdSec}
            active={active}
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
