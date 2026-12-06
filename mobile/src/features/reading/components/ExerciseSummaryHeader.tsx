import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  Filter,
  Languages,
  Layers,
  List,
  Play,
  Type,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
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

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <View style={styles.summaryTopRow}>
          <View style={styles.summaryTitleCol}>
            <Text style={[styles.summaryTitle, { color: theme.textPrimary }]}>
              Voortgang: {overall.understoodCount} van {overall.totalItems} begrepen
            </Text>
            {overall.practiceCount > 0 && (
              <Text style={[styles.summarySub, { color: theme.primary }]}>
                {overall.practiceCount} gemarkeerd als nog oefenen
              </Text>
            )}
          </View>
          <Text style={[styles.summaryPct, { color: theme.primary }]}>{overall.progressPct}%</Text>
        </View>

        <View style={[styles.progressTrack, { backgroundColor: theme.surface }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: theme.olive, width: `${overall.progressPct}%` },
            ]}
          />
        </View>

        {canResume && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onResume();
            }}
            style={[styles.resumeBtn, { backgroundColor: theme.primary }]}
          >
            <Play size={13} color="#FFFFFF" />
            <Text style={styles.resumeBtnText}>Ga verder waar je was</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.tabRow}>
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          const isDone = tab.totalCount > 0 && tab.understoodCount === tab.totalCount;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                Haptics.selectionAsync();
                onSelectTab(tab.key);
              }}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: isActive ? theme.primarySoft : theme.surfaceElevated,
                  borderColor: isActive
                    ? theme.primary
                    : isDone
                      ? theme.olive
                      : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabLabel,
                  { color: isActive ? theme.primary : theme.textPrimary },
                ]}
                numberOfLines={1}
              >
                {tab.shortLabelNl}
              </Text>
              <Text
                style={[
                  styles.tabMeta,
                  { color: isDone ? theme.olive : theme.textSecondary },
                ]}
                numberOfLines={1}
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
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onToggleDisplayMode();
          }}
          style={[
            styles.controlChip,
            {
              backgroundColor:
                displayMode === "focus" ? theme.primarySoft : theme.surfaceElevated,
              borderColor: displayMode === "focus" ? theme.primary : theme.border,
            },
          ]}
        >
          {displayMode === "focus" ? (
            <Layers size={13} color={theme.primary} />
          ) : (
            <List size={13} color={theme.textSecondary} />
          )}
          <Text
            style={[
              styles.controlText,
              { color: displayMode === "focus" ? theme.primary : theme.textSecondary },
            ]}
          >
            {displayMode === "focus" ? "Focus (1 per keer)" : "Lijstweergave"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onCycleScriptMode();
          }}
          style={[
            styles.controlChip,
            {
              backgroundColor:
                scriptMode === "serto" ? theme.primarySoft : theme.surfaceElevated,
              borderColor: scriptMode === "serto" ? theme.primary : theme.border,
            },
          ]}
        >
          <Type
            size={13}
            color={scriptMode === "serto" ? theme.primary : theme.textSecondary}
          />
          <Text
            style={[
              styles.controlText,
              { color: scriptMode === "serto" ? theme.primary : theme.textSecondary },
            ]}
          >
            {SCRIPT_LABELS[scriptMode]}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onToggleShowNl();
          }}
          style={[
            styles.controlChip,
            {
              backgroundColor: showNl ? theme.primarySoft : theme.surfaceElevated,
              borderColor: showNl ? theme.primary : theme.border,
            },
          ]}
        >
          <Languages size={13} color={showNl ? theme.primary : theme.textSecondary} />
          <Text
            style={[
              styles.controlText,
              { color: showNl ? theme.primary : theme.textSecondary },
            ]}
          >
            {showNl ? "NL aan" : "NL uit"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onToggleFilter();
          }}
          style={[
            styles.controlChip,
            {
              backgroundColor:
                filterMode === "practice" ? theme.primarySoft : theme.surfaceElevated,
              borderColor: filterMode === "practice" ? theme.primary : theme.border,
            },
          ]}
        >
          <Filter
            size={13}
            color={filterMode === "practice" ? theme.primary : theme.textSecondary}
          />
          <Text
            style={[
              styles.controlText,
              { color: filterMode === "practice" ? theme.primary : theme.textSecondary },
            ]}
          >
            {filterMode === "practice"
              ? `Nog oefenen (${overall.practiceCount})`
              : "Filter: Alle"}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  summaryTitleCol: { flex: 1, gap: 2 },
  summaryTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
  summarySub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11.5 },
  summaryPct: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  resumeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  resumeBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12.5,
    color: "#FFFFFF",
  },
  tabRow: {
    flexDirection: "row",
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
  tabLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5 },
  tabMeta: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 10.5 },
  tabDuration: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 10 },
  controlsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  controlChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  controlText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
});
