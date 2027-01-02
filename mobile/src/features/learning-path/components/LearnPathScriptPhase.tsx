import React, { useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import { BookOpen, ChevronUp } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { NavRowCard } from "@suryoye-ui";
import { CompletedPartAnchorCard } from "./CompletedPartAnchorCard";
import type { ScriptPhaseSummary } from "../../alphabet/engine/scriptCurriculum";
import { buildScriptAnchorStatusNl } from "../engine/learnPathLayoutModel";
import { resolveRailConnectors } from "../engine/learnPathPhaseModel";
import {
  isEarlyScriptExam,
  ScriptEarlyExamNote,
  ScriptExamPathRow,
  ScriptLessonPathRow,
  type ScriptPathHandlers,
} from "./LearnPathScriptRows";
import { getScriptWording } from "../../../engine/scriptWording";

/** Stands beside the part numbers, which start at 1 when the script is not a part of its own. */
const SCRIPT_SECTION_KEY = 0;

interface LearnPathScriptPhaseProps extends ScriptPathHandlers {
  summary: ScriptPhaseSummary;
  showActiveHighlight: boolean;
  isPhaseExamActive: boolean;
  scriptLearnedCount: number;
  scriptTotalCount: number;
  onOpenAlphabetReference: () => void;
  onMeasurePartLayout?: (partNumber: number, y: number) => void;
  onMeasureActiveInPart?: (partNumber: number, yRelativeToPart: number, height: number) => void;
}

/**
 * Roadmap section for Part 1 (Het Schrift / Fase 1) on the Learning Path.
 * Mirrors Part 2+ structure: S1..S6 nodes with round metadata, locks, and closing Fasetoets 1.
 * Transitions to a permanent "Het schrift" anchor card only after Fasetoets 1 is passed.
 */
export const LearnPathScriptPhase: React.FC<LearnPathScriptPhaseProps> = ({
  summary,
  showActiveHighlight,
  isPhaseExamActive,
  scriptLearnedCount,
  scriptTotalCount,
  onOpenScriptLesson,
  onOpenCompletedLesson,
  onOpenPhaseExam,
  onOpenRemediation,
  onOpenAlphabetReference,
  onMeasurePartLayout,
  onMeasureActiveInPart,
}) => {
  const theme = useSuryoyeTheme();
  const wording = getScriptWording();
  const isAnchorByDefault = summary.isPhaseFullyPassed;
  const [manualExpanded, setManualExpanded] = useState(false);

  const isExpanded = !isAnchorByDefault || manualExpanded;

  if (!isExpanded) {
    const statusNl = buildScriptAnchorStatusNl(summary, scriptLearnedCount, scriptTotalCount);

    return (
      <View onLayout={(e) => onMeasurePartLayout?.(SCRIPT_SECTION_KEY, e.nativeEvent.layout.y)}>
        <CompletedPartAnchorCard
          titleNl={wording.partAnchorTitleNl}
          subtitleNl={statusNl}
          accessibilityLabel={`${wording.partTitleNl}, ${statusNl}. Tik om uit te klappen`}
          onExpand={() => setManualExpanded(true)}
        />
      </View>
    );
  }

  const showsEarlyNote = isEarlyScriptExam(summary);
  const isExamActive = isPhaseExamActive && showActiveHighlight;
  const handlers = {
    onOpenScriptLesson,
    onOpenCompletedLesson,
    onOpenPhaseExam,
    onOpenRemediation,
  };
  const handleMeasureActive = (e: LayoutChangeEvent) =>
    onMeasureActiveInPart?.(
      SCRIPT_SECTION_KEY,
      e.nativeEvent.layout.y,
      e.nativeEvent.layout.height
    );

  return (
    <View
      style={styles.sectionWrap}
      onLayout={(e) => onMeasurePartLayout?.(SCRIPT_SECTION_KEY, e.nativeEvent.layout.y)}
    >
      <View style={styles.headerBlock}>
        <Text style={[styles.partHeader, { color: theme.primaryText }]}>
          {wording.partTitleNl.toUpperCase()}
        </Text>
        <View style={styles.phaseHeaderRow}>
          <Text style={[styles.phaseLabel, { color: theme.textMuted }]}>
            {wording.phaseLabelNl ? `${wording.phaseLabelNl.toUpperCase()}: ` : ""}LETTERS &
            KLINKERS
          </Text>
          {isAnchorByDefault && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setManualExpanded(false);
              }}
              accessibilityRole="button"
              accessibilityState={{ expanded: true }}
              accessibilityLabel={`${wording.phaseLabelNl ? `${wording.phaseLabelNl}: ` : ""}Het schrift inklappen`}
              hitSlop={15}
              style={styles.collapseBtn}
            >
              <Text style={[styles.collapseBtnText, { color: theme.textSecondary }]}>
                Inklappen
              </Text>
              <ChevronUp size={14} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>

        {(isAnchorByDefault || showsEarlyNote) && (
          <View style={styles.stripList}>
            {isAnchorByDefault && (
              <NavRowCard
                onPress={() => {
                  triggerSelectionHaptic();
                  onOpenAlphabetReference();
                }}
                leading={<BookOpen size={14} color={theme.primaryText} />}
              >
                <Text style={[styles.stripText, { color: theme.textPrimary }]}>
                  Open alfabet en klinkers naslagwerk
                </Text>
              </NavRowCard>
            )}

            {showsEarlyNote && <ScriptEarlyExamNote onPress={onOpenPhaseExam} />}
          </View>
        )}
      </View>

      {summary.lessons.map((item, idx) => {
        const isActive = showActiveHighlight && item.state === "active" && !isPhaseExamActive;
        return (
          <ScriptLessonPathRow
            key={item.lesson.id}
            item={item}
            isActive={isActive}
            connectors={resolveRailConnectors({
              isFirst: idx === 0,
              isPassed: item.state === "completed",
              isCurrentOrReady: isActive,
              prevPassed: idx > 0 && summary.lessons[idx - 1].state === "completed",
            })}
            handlers={handlers}
            onLayout={handleMeasureActive}
          />
        );
      })}

      <ScriptExamPathRow
        summary={summary}
        isActive={isExamActive}
        connectors={{
          topConnector: summary.isCompleted ? "completed" : "default",
          bottomConnector: "hidden",
        }}
        handlers={handlers}
        onLayout={handleMeasureActive}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  sectionWrap: { marginBottom: 16 },
  headerBlock: { marginBottom: 8, gap: 4 },
  partHeader: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11, letterSpacing: 1.2 },
  phaseHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  phaseLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
    flexShrink: 1,
    minWidth: 0,
  },
  collapseBtn: { flexDirection: "row", alignItems: "center", gap: 3 },
  collapseBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  stripList: { marginTop: 6, gap: 6 },
  stripText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
});
