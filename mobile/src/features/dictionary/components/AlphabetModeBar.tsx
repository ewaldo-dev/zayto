import React from "react";
import { StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Grid2x2 } from "lucide-react-native";
import { IconButton, SegmentedControl, type SegmentedControlOption } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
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
          <IconButton
            onPress={onOpenPicker}
            accessibilityLabel="Open A-Z letteroverzicht"
            label={activeLetter ?? "A-Z"}
            icon={<Grid2x2 size={14} color={theme.primaryText} />}
          />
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
});
