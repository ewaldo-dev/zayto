import type React from "react";
import { StyleSheet, View } from "react-native";
import { Languages, Layers, List } from "lucide-react-native";
import {
  Pill,
  PILL_ICON_SIZE,
  PILL_ROW_HIT_SLOP,
  SegmentedControl,
  type SegmentedControlOption,
} from "@suryoye-ui";
import type { ReadingScriptMode, ReadingViewMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";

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
        <Pill
          label={viewMode === "paged" ? "Deel voor deel" : "Volledig verhaal"}
          size="md"
          tone="elevated"
          bordered
          haptic
          hitSlop={PILL_ROW_HIT_SLOP}
          onPress={onToggleViewMode}
          leadingIcon={
            viewMode === "paged" ? (
              <Layers size={PILL_ICON_SIZE.md} color={theme.textSecondary} />
            ) : (
              <List size={PILL_ICON_SIZE.md} color={theme.textSecondary} />
            )
          }
          style={styles.subControlPill}
        />

        {hasAnyNlTranslation && (
          <Pill
            label={showAllTranslations ? "Verberg NL" : "Alles in NL"}
            size="md"
            tone={showAllTranslations ? "primary" : "elevated"}
            bordered
            selected={showAllTranslations}
            haptic
            hitSlop={PILL_ROW_HIT_SLOP}
            onPress={onToggleShowAllTranslations}
            leadingIcon={
              <Languages
                size={PILL_ICON_SIZE.md}
                color={showAllTranslations ? theme.primaryText : theme.textSecondary}
              />
            }
            style={styles.subControlPill}
          />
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
  subControlPill: { flexGrow: 1 },
});
