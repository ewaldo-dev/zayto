import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Filter, Languages, Layers, List, Play, Type } from "lucide-react-native";
import { GoalProgressCard, Pill, PILL_ROW_HIT_SLOP, SuryoyeButton } from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type { ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type {
  ExerciseFilterMode,
  ExerciseProgressSummary,
  ExerciseSectionTabKey,
  ExerciseTabSummary,
} from "../model/readingExerciseModel";

export type ExerciseDisplayMode = "list" | "focus";

interface ExerciseSummaryHeaderProps {
  overall: ExerciseProgressSummary;
  tabs: ExerciseTabSummary[];
  activeTab: ExerciseSectionTabKey;
  onSelectTab: (key: ExerciseSectionTabKey) => void;
  filterMode: ExerciseFilterMode;
  onToggleFilter: () => void;
  scriptMode: ReadingScriptMode;
  onCycleScriptMode: () => void;
  showNl: boolean;
  onToggleShowNl: () => void;
  displayMode: ExerciseDisplayMode;
  onToggleDisplayMode: () => void;
  canResume: boolean;
  onResume: () => void;
}

const TAB_MIN_WIDTH = 84;

const SCRIPT_LABELS: Record<ReadingScriptMode, string> = {
  both: "Beide schriften",
  serto: "Alleen Serto",
  latin: "Alleen Latijn",
};

/**
 * Compact exercise dashboard: honest overall progress, one-tap "Ga verder",
 * 3 section tabs (Begrip, Grammatica, Verdieping) with difficulty badges,
 * and a single clean control row for filter, script mode, Dutch toggle, and focus mode.
 */
export const ExerciseSummaryHeader: React.FC<ExerciseSummaryHeaderProps> = ({
  overall,
  tabs,
  activeTab,
  onSelectTab,
  filterMode,
  onToggleFilter,
  scriptMode,
  onCycleScriptMode,
  showNl,
  onToggleShowNl,
  displayMode,
  onToggleDisplayMode,
  canResume,
  onResume,
}) => {
  const theme = useSuryoyeTheme();
  const { fontScale } = useWindowDimensions();
  // Three tabs fit side by side at normal text size and wrap once large text needs the room.
  const tabMinWidth = TAB_MIN_WIDTH * Math.max(1, fontScale);

  return (
    <View style={styles.wrap}>
      <GoalProgressCard
        title={`Voortgang: ${overall.understoodCount} van ${overall.totalItems} begrepen`}
        meta={`${overall.progressPct}%`}
        progressPct={overall.progressPct}
        hint={
          overall.practiceCount > 0
            ? `${overall.practiceCount} gemarkeerd als nog oefenen`
            : undefined
        }
        tone="olive"
      />

      {canResume && (
        <SuryoyeButton
          label="Ga verder waar je was"
          variant="primary"
          haptic="selection"
          icon={<Play size={14} color={theme.onPrimary} />}
          onPress={onResume}
        />
      )}

      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          const isDone = tab.totalCount > 0 && tab.understoodCount === tab.totalCount;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectTab(tab.key);
              }}
              style={[
                styles.tabBtn,
                {
                  minWidth: tabMinWidth,
                  backgroundColor: isActive ? theme.primarySoft : theme.surfaceElevated,
                  borderColor: isActive
                    ? theme.primaryIndicator
                    : isDone
                      ? theme.oliveIndicator
                      : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabLabel,
                  { color: isActive ? theme.primaryText : theme.textPrimary },
                ]}
              >
                {tab.shortLabelNl}
              </Text>
              <Text
                style={[styles.tabMeta, { color: isDone ? theme.oliveText : theme.textSecondary }]}
              >
                {tab.understoodCount}/{tab.totalCount} ({tab.levelLabelNl})
              </Text>
              {tab.estimatedMinutes > 0 && (
                <Text style={[styles.tabDuration, { color: theme.textMuted }]}>
                  ~{tab.estimatedMinutes} min
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.controlsRow}
      >
        <Pill
          label={displayMode === "focus" ? "Focus (1 per keer)" : "Lijstweergave"}
          size="sm"
          tone={displayMode === "focus" ? "primary" : "elevated"}
          bordered
          selected={displayMode === "focus"}
          haptic
          hitSlop={PILL_ROW_HIT_SLOP}
          onPress={onToggleDisplayMode}
          leadingIcon={
            displayMode === "focus" ? (
              <Layers size={13} color={theme.primaryText} />
            ) : (
              <List size={13} color={theme.textSecondary} />
            )
          }
        />

        <Pill
          label={SCRIPT_LABELS[scriptMode]}
          size="sm"
          tone={scriptMode !== "both" ? "primary" : "elevated"}
          bordered
          haptic
          hitSlop={PILL_ROW_HIT_SLOP}
          onPress={onCycleScriptMode}
          accessibilityLabel={`Schriftweergave: ${SCRIPT_LABELS[scriptMode]}`}
          accessibilityHint="Tik om te wisselen tussen beide schriften, alleen Serto en alleen Latijn"
          leadingIcon={
            <Type
              size={13}
              color={scriptMode !== "both" ? theme.primaryText : theme.textSecondary}
            />
          }
        />

        <Pill
          label={showNl ? "NL aan" : "NL uit"}
          size="sm"
          tone={showNl ? "primary" : "elevated"}
          bordered
          selected={showNl}
          haptic
          hitSlop={PILL_ROW_HIT_SLOP}
          onPress={onToggleShowNl}
          leadingIcon={
            <Languages size={13} color={showNl ? theme.primaryText : theme.textSecondary} />
          }
        />

        <Pill
          label={
            filterMode === "practice" ? `Nog oefenen (${overall.practiceCount})` : "Filter: alle"
          }
          size="sm"
          tone={filterMode === "practice" ? "primary" : "elevated"}
          bordered
          selected={filterMode === "practice"}
          haptic
          hitSlop={PILL_ROW_HIT_SLOP}
          onPress={onToggleFilter}
          leadingIcon={
            <Filter
              size={13}
              color={filterMode === "practice" ? theme.primaryText : theme.textSecondary}
            />
          }
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  tabRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 9,
    alignItems: "center",
    gap: 2,
  },
  tabLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5, textAlign: "center" },
  tabMeta: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 10.5, textAlign: "center" },
  tabDuration: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 10 },
  controlsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
});
