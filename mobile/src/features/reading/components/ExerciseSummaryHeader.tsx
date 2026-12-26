import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Filter, Languages, Layers, List, Play, Type } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP } from "../../../components/suryoye-ui/Pill";
import { SmoothProgressBar } from "../../../components/suryoye-ui/SmoothProgressBar";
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
              <Text style={[styles.summarySub, { color: theme.primaryText }]}>
                {overall.practiceCount} gemarkeerd als nog oefenen
              </Text>
            )}
          </View>
          <Text style={[styles.summaryPct, { color: theme.primaryText }]}>
            {overall.progressPct}%
          </Text>
        </View>

        <SmoothProgressBar
          progressPct={overall.progressPct}
          trackColor={theme.surface}
          fillColor={theme.olive}
          height={6}
          radius={3}
          style={styles.summaryProgress}
        />

        {canResume && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onResume();
            }}
            style={[styles.resumeBtn, { backgroundColor: theme.primary }]}
          >
            <Play size={13} color={theme.onPrimary} />
            <Text style={[styles.resumeBtnText, { color: theme.onPrimary }]}>
              Ga verder waar je was
            </Text>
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
                triggerSelectionHaptic();
                onSelectTab(tab.key);
              }}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: isActive ? theme.primarySoft : theme.surfaceElevated,
                  borderColor: isActive ? theme.primary : isDone ? theme.olive : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabLabel,
                  { color: isActive ? theme.primaryText : theme.textPrimary },
                ]}
                numberOfLines={1}
              >
                {tab.shortLabelNl}
              </Text>
              <Text
                style={[styles.tabMeta, { color: isDone ? theme.oliveText : theme.textSecondary }]}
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
          tone={scriptMode === "serto" ? "primary" : "elevated"}
          bordered
          selected={scriptMode === "serto"}
          haptic
          hitSlop={PILL_ROW_HIT_SLOP}
          onPress={onCycleScriptMode}
          leadingIcon={
            <Type
              size={13}
              color={scriptMode === "serto" ? theme.primaryText : theme.textSecondary}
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
          label={filterMode === "practice" ? `Nog oefenen (${overall.practiceCount})` : "Filter: Alle"}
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
  summaryProgress: { flex: 0, width: "100%" },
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
});
