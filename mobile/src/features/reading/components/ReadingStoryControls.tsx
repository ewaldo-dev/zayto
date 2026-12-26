import type React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Languages, Layers, List } from "lucide-react-native";
import {
  SegmentedControl,
  type SegmentedControlOption,
} from "../../../components/suryoye-ui/SegmentedControl";
import type { ReadingScriptMode, ReadingViewMode } from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ReadingStoryControlsProps {
  scriptMode: ReadingScriptMode;
  viewMode: ReadingViewMode;
  hasAnyNlTranslation: boolean;
  showAllTranslations: boolean;
  onChangeScriptMode: (next: ReadingScriptMode) => void;
  onToggleViewMode: () => void;
  onToggleShowAllTranslations: () => void;
}

const MODE_OPTIONS: readonly SegmentedControlOption<ReadingScriptMode>[] = [
  { value: "both", label: "Beide" },
  { value: "serto", label: "Alleen Serto" },
  { value: "latin", label: "Alleen Latijn" },
];

/**
 * Top reading controls bar for switching script display mode, paged vs full story
 * view, and global Dutch translation visibility.
 */
export const ReadingStoryControls: React.FC<ReadingStoryControlsProps> = ({
  scriptMode,
  viewMode,
  hasAnyNlTranslation,
  showAllTranslations,
  onChangeScriptMode,
  onToggleViewMode,
  onToggleShowAllTranslations,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View style={styles.controlsWrap}>
      <SegmentedControl
        variant="cards"
        size="sm"
        haptic="selection"
        options={MODE_OPTIONS}
        value={scriptMode}
        onChange={onChangeScriptMode}
      />

      <View style={styles.subControlRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            triggerSelectionHaptic();
            onToggleViewMode();
          }}
          style={[
            styles.subControlBtn,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          {viewMode === "paged" ? (
            <Layers size={13} color={theme.primaryText} />
          ) : (
            <List size={13} color={theme.primaryText} />
          )}
          <Text style={[styles.subControlText, { color: theme.textPrimary }]}>
            {viewMode === "paged" ? "Deel voor deel" : "Volledig verhaal"}
          </Text>
        </Pressable>

        {hasAnyNlTranslation && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: showAllTranslations }}
            onPress={() => {
              triggerSelectionHaptic();
              onToggleShowAllTranslations();
            }}
            style={[
              styles.subControlBtn,
              {
                backgroundColor: showAllTranslations ? theme.primarySoft : theme.surfaceElevated,
                borderColor: showAllTranslations ? theme.primary : theme.border,
              },
            ]}
          >
            <Languages
              size={13}
              color={showAllTranslations ? theme.primaryText : theme.textSecondary}
            />
            <Text
              style={[
                styles.subControlText,
                { color: showAllTranslations ? theme.primaryText : theme.textSecondary },
              ]}
            >
              {showAllTranslations ? "Verberg NL" : "Alles in NL"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  controlsWrap: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 8,
  },
  subControlRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  subControlBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  subControlText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
    textAlign: "center",
  },
});
