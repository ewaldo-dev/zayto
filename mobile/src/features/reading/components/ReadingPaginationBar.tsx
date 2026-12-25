import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight, ClipboardList } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ReadingPaginationBarProps {
  currentIndex: number;
  total: number;
  hasExercises: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenExercises: () => void;
}

/**
 * Compact one-handed pagination bar for paged Qëryono reading mode.
 * Displays linear progress ("Deel X van Y") and transitions smoothly into exercises.
 */
export const ReadingPaginationBar: React.FC<ReadingPaginationBarProps> = ({
  currentIndex,
  total,
  hasExercises,
  onPrev,
  onNext,
  onOpenExercises,
}) => {
  const theme = useSuryoyeTheme();
  const isFirst = currentIndex <= 0;
  const isLast = currentIndex >= total - 1;
  const progressPct = total > 0 ? ((currentIndex + 1) / total) * 100 : 100;

  return (
    <View
      style={[styles.wrap, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}
    >
      <View style={styles.progressHeader}>
        <Text style={[styles.counterText, { color: theme.textSecondary }]}>
          Deel {currentIndex + 1} van {total}
        </Text>
        <Text style={[styles.pctText, { color: theme.textMuted }]}>{Math.round(progressPct)}%</Text>
      </View>

      <View style={[styles.track, { backgroundColor: theme.surface }]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: theme.primary, width: `${Math.min(100, progressPct)}%` },
          ]}
        />
      </View>

      <View style={styles.btnRow}>
        <Pressable
          onPress={() => {
            if (isFirst) return;
            triggerSelectionHaptic();
            onPrev();
          }}
          disabled={isFirst}
          style={[
            styles.navBtn,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: isFirst ? 0.42 : 1,
            },
          ]}
        >
          <ChevronLeft size={16} color={theme.textPrimary} />
          <Text style={[styles.navText, { color: theme.textPrimary }]}>Vorige</Text>
        </Pressable>

        {isLast && hasExercises ? (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onOpenExercises();
            }}
            style={[styles.navBtnPrimary, { backgroundColor: theme.primary }]}
          >
            <ClipboardList size={15} color={theme.onPrimary} />
            <Text style={[styles.navTextPrimary, { color: theme.onPrimary }]}>Naar oefeningen</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              if (isLast) return;
              triggerSelectionHaptic();
              onNext();
            }}
            disabled={isLast}
            style={[
              styles.navBtnPrimary,
              {
                backgroundColor: isLast ? theme.surface : theme.primary,
                borderWidth: isLast ? 1 : 0,
                borderColor: theme.border,
                opacity: isLast ? 0.45 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.navTextPrimary,
                { color: isLast ? theme.textSecondary : theme.onPrimary },
              ]}
            >
              Volgende
            </Text>
            <ChevronRight size={16} color={isLast ? theme.textSecondary : theme.onPrimary} />
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  counterText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  pctText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 3,
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
  },
  navBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  navText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13, flexShrink: 1 },
  navBtnPrimary: {
    flex: 1.35,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  navTextPrimary: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flexShrink: 1,
    textAlign: "center",
  },
});
