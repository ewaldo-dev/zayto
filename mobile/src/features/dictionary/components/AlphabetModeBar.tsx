import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Grid2x2 } from "lucide-react-native";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "../../../components/suryoye-ui/SegmentedControl";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { DictionarySortMode } from "../dictionaryModel";

const LANGUAGE_OPTIONS: readonly SegmentedControlOption<"az_nl" | "az_surayt">[] = [
  { value: "az_nl", label: "Nederlands" },
  { value: "az_surayt", label: "Surayt" },
];

interface AlphabetModeBarProps {
  activeSortMode: "az_nl" | "az_surayt";
  activeLetter: string | null;
  showPickerButton: boolean;
  onSelectSortMode: (mode: DictionarySortMode) => void;
  onOpenPicker: () => void;
}

/**
 * Animated segmented language toggle (Nederlands vs. Surayt) with a UI-thread
 * Reanimated sliding indicator pill and a compact A-Z grid trigger button.
 */
export const AlphabetModeBar: React.FC<AlphabetModeBarProps> = React.memo(
  ({ activeSortMode, activeLetter, showPickerButton, onSelectSortMode, onOpenPicker }) => {
    const theme = useSuryoyeTheme();

    return (
      <Animated.View
        entering={FadeIn.duration(150)}
        exiting={FadeOut.duration(120)}
        style={styles.barWrap}
      >
        <SegmentedControl
          variant="track"
          size="sm"
          animated
          haptic="selection"
          options={LANGUAGE_OPTIONS}
          value={activeSortMode}
          onChange={onSelectSortMode}
          style={styles.langToggle}
        />

        {showPickerButton && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onOpenPicker();
            }}
            accessibilityRole="button"
            accessibilityLabel="Open A-Z letteroverzicht"
            style={({ pressed }) => [
              styles.gridBtn,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.78 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              },
            ]}
          >
            <Grid2x2 size={14} color={theme.primaryText} />
            <Text style={[styles.gridBtnText, { color: theme.primaryText }]}>
              {activeLetter ?? "A-Z"}
            </Text>
          </Pressable>
        )}
      </Animated.View>
    );
  }
);

AlphabetModeBar.displayName = "AlphabetModeBar";

const styles = StyleSheet.create({
  barWrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 6,
    ...centeredContentStyle,
    gap: 8,
  },
  langToggle: {
    flex: 1,
  },
  gridBtn: {
    alignSelf: "stretch",
    minHeight: 44,
    minWidth: 52,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  gridBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});
