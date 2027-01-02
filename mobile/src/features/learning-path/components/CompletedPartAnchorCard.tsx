import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, ChevronDown } from "lucide-react-native";
import { Pill } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface CompletedPartAnchorCardProps {
  titleNl: string;
  subtitleNl: string;
  /** A part before the start point is open, not done: no check mark and no olive. */
  isBeforeStart?: boolean;
  onExpand: () => void;
  accessibilityLabel?: string;
}

/**
 * Shared collapsed card for curriculum parts that are completed or before the start point.
 * Provides a uniform status signal and single-tap expansion.
 */
export const CompletedPartAnchorCard: React.FC<CompletedPartAnchorCardProps> = ({
  titleNl,
  subtitleNl,
  isBeforeStart = false,
  onExpand,
  accessibilityLabel,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.anchorWrap}>
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          onExpand();
        }}
        accessible
        accessibilityRole="button"
        accessibilityState={{ expanded: false }}
        // React Native Web drops `accessibilityState`.
        aria-expanded={false}
        accessibilityLabel={
          accessibilityLabel ?? `${titleNl}, ${subtitleNl}. Tik om uit te klappen`
        }
        style={({ pressed }) => [
          styles.anchorCard,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: isBeforeStart ? theme.border : theme.olive,
            opacity: pressed ? 0.86 : 1,
          },
        ]}
      >
        {!isBeforeStart && (
          <View style={[styles.anchorIcon, { backgroundColor: theme.olive }]}>
            <Check size={14} color={theme.onOlive} strokeWidth={3} />
          </View>
        )}
        <View style={styles.anchorTextWrap}>
          <Text style={[styles.anchorTitle, { color: theme.textPrimary }]}>{titleNl}</Text>
          {isBeforeStart ? (
            <Pill label={subtitleNl} tone="neutral" size="xs" style={styles.statusPill} />
          ) : (
            <Text style={[styles.anchorSub, { color: theme.textSecondary }]}>{subtitleNl}</Text>
          )}
        </View>
        <ChevronDown size={18} color={theme.textMuted} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  anchorWrap: {
    marginBottom: 14,
  },
  anchorCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 11,
  },
  anchorIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  anchorTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  anchorTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  anchorSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 1,
  },
  statusPill: {
    alignSelf: "flex-start",
    marginTop: 4,
  },
});
