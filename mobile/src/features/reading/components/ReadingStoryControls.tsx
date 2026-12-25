import type React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Languages, Layers, List } from "lucide-react-native";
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

const MODE_OPTIONS: { key: ReadingScriptMode; label: string }[] = [
  { key: "both", label: "Beide" },
  { key: "serto", label: "Alleen Serto" },
  { key: "latin", label: "Alleen Latijn" },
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
      <View style={styles.modeRow}>
        {MODE_OPTIONS.map((opt) => {
          const active = scriptMode === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                triggerSelectionHaptic();
                onChangeScriptMode(opt.key);
              }}
              style={[
                styles.modeBtn,
                {
                  backgroundColor: active ? theme.primary : theme.surfaceElevated,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.modeLabel,
                  { color: active ? theme.onPrimary : theme.textSecondary },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.subControlRow}>
        <Pressable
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
  modeRow: { flexDirection: "row", gap: 8 },
  modeBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  modeLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12, textAlign: "center" },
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
