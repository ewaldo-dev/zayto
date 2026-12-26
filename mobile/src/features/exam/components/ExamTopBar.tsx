import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Clock, X } from "lucide-react-native";
import { SmoothProgressBar } from "../../../components/suryoye-ui/SmoothProgressBar";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";

export interface ExamTopBarProps {
  title: string;
  currentQuestion: number;
  totalQuestions: number;
  remainingSec: number;
  lowTimeThresholdSec?: number;
  progressFillColor?: string;
  onAbort: () => void;
  abortAccessibilityLabel?: string;
  bordered?: boolean;
}

/**
 * Formats remaining exam seconds as M:SS, clamping negative values to 0:00.
 */
export function formatExamClock(sec: number): string {
  const clamped = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

/**
 * Two-tier top bar shared by script, chapter, and phase exams.
 * Keeps the close button, SmoothProgressBar, and timer pill on row 1,
 * and gives the exam title full wrapping width beside the counter on row 2
 * so titles never truncate at 320px or enlarged system font sizes.
 */
export const ExamTopBar: React.FC<ExamTopBarProps> = ({
  title,
  currentQuestion,
  totalQuestions,
  remainingSec,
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
            hitSlop={10}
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

          <View
            style={[
              styles.timerPill,
              {
                backgroundColor: isLowTime ? theme.primarySoft : theme.surface,
                borderColor: isLowTime ? theme.error : theme.border,
              },
            ]}
          >
            <Clock size={13} color={isLowTime ? theme.errorText : theme.textSecondary} />
            <Text
              selectable={false}
              style={[styles.timerText, { color: isLowTime ? theme.errorText : theme.textPrimary }]}
            >
              {formatExamClock(remainingSec)}
            </Text>
          </View>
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
    paddingTop: 8,
    paddingBottom: 10,
  },
  inner: {
    ...centeredContentStyle,
    gap: 6,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  closeBtn: {
    padding: 4,
    marginLeft: -4,
    flexShrink: 0,
  },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 0,
  },
  timerText: {
    fontFamily: SURAYT_FONTS.latinBold,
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
    flexGrow: 1,
    flexShrink: 1,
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
