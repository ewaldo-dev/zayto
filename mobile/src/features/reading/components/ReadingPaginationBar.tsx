import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight, ClipboardList } from "lucide-react-native";
import { SmoothProgressBar, SuryoyeButton } from "@suryoye-ui";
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

      <SmoothProgressBar
        progressPct={progressPct}
        trackColor={theme.surface}
        fillColor={theme.primary}
        height={6}
        radius={3}
        fullWidth
      />

      <View style={styles.btnRow}>
        <SuryoyeButton
          label="Vorige"
          variant="secondary"
          haptic="selection"
          disabled={isFirst}
          onPress={onPrev}
          icon={
            <ChevronLeft size={16} color={isFirst ? theme.disabledText : theme.textPrimary} />
          }
          style={styles.navBtn}
          labelStyle={styles.navText}
        />

        {isLast && hasExercises ? (
          <SuryoyeButton
            label="Naar oefeningen"
            variant="primary"
            haptic="selection"
            onPress={onOpenExercises}
            icon={<ClipboardList size={15} color={theme.onPrimary} />}
            style={styles.navBtnPrimary}
            labelStyle={styles.navText}
          />
        ) : (
          <SuryoyeButton
            label="Volgende"
            variant="primary"
            haptic="selection"
            disabled={isLast}
            onPress={onNext}
            trailingIcon={
              <ChevronRight size={16} color={isLast ? theme.disabledText : theme.onPrimary} />
            }
            style={styles.navBtnPrimary}
            labelStyle={styles.navText}
          />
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
  btnRow: {
    flexDirection: "row",
    gap: 10,
  },
  navBtn: {
    flex: 1,
    paddingHorizontal: 10,
  },
  navBtnPrimary: {
    flex: 1.35,
    paddingHorizontal: 10,
  },
  navText: {
    fontSize: 13,
  },
});
