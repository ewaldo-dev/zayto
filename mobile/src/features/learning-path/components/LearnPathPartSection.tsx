import React, { useCallback, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronUp } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { ChapterStoryProgress } from "../../../core/db/repositories";
import type { PhaseChapter } from "../../../engine/learningProgress";
import { BEFORE_START_LABEL_NL } from "../../../engine/chapterCountsFormatter";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import {
  buildPartMilestoneSubtitle,
  CurriculumPartSummary,
  shouldCollapsePartByDefault,
} from "../engine/learnPathLayoutModel";
import { CompletedPartAnchorCard } from "./CompletedPartAnchorCard";
import { LearnPathPhaseSection } from "./LearnPathPhaseSection";
import type { RenderChapterExtras } from "./LearnPathScriptRows";

interface LearnPathPartSectionProps {
  part: CurriculumPartSummary;
  activeLessonId: string | null;
  activePhaseExamKey: string | null;
  isScriptGateActive: boolean;
  completedStories: Record<string, ChapterStoryProgress>;
  onTapChapter: (lesson: PhaseChapter) => void;
  onTapChapterStory: (
    story: ChapterStoryDefinition,
    isUnlocked: boolean,
    anchorTitleNl: string
  ) => void;
  onTapPhaseExam: (
    phaseExamKey: string,
    isPhaseExamUnlocked: boolean,
    lockMessageNl: string | null,
    needsRemediation: boolean,
    lastPhaseLessonId: string
  ) => void;
  renderChapterExtras?: RenderChapterExtras;
  openScriptOrder?: number | null;
  onMeasurePartLayout?: (partNumber: number, y: number) => void;
  onMeasureActiveInPart?: (partNumber: number, yRelativeToPart: number, height: number) => void;
}

/**
 * Renders a full part of the learning path after Part 1.
 * Automatically collapses parts that are completed or before the start point into a uniform CompletedPartAnchorCard
 * with milestone metrics, matching Part 1's behavior.
 */
export const LearnPathPartSection: React.FC<LearnPathPartSectionProps> = ({
  part,
  activeLessonId,
  activePhaseExamKey,
  isScriptGateActive,
  completedStories,
  onTapChapter,
  onTapChapterStory,
  onTapPhaseExam,
  renderChapterExtras,
  openScriptOrder = null,
  onMeasurePartLayout,
  onMeasureActiveInPart,
}) => {
  const theme = useSuryoyeTheme();
  const isAnchorByDefault = shouldCollapsePartByDefault(part, openScriptOrder);
  const [manualExpanded, setManualExpanded] = useState(false);

  const phaseYMapRef = useRef<Record<number, number>>({});
  const activeRowRef = useRef<{ phaseId: number; y: number; height: number } | null>(null);

  const emitActivePosition = useCallback(() => {
    const active = activeRowRef.current;
    if (!active) return;
    const phaseY = phaseYMapRef.current[active.phaseId];
    if (typeof phaseY !== "number") return;
    onMeasureActiveInPart?.(part.partNumber, phaseY + active.y, active.height);
  }, [onMeasureActiveInPart, part.partNumber]);

  const handleMeasurePhase = useCallback(
    (phaseId: number, y: number) => {
      phaseYMapRef.current[phaseId] = y;
      emitActivePosition();
    },
    [emitActivePosition]
  );

  const handleMeasureActiveRow = useCallback(
    (phaseId: number, y: number, height: number) => {
      activeRowRef.current = { phaseId, y, height };
      emitActivePosition();
    },
    [emitActivePosition]
  );

  const isExpanded = !isAnchorByDefault || manualExpanded;

  if (!isExpanded) {
    return (
      <View onLayout={(e) => onMeasurePartLayout?.(part.partNumber, e.nativeEvent.layout.y)}>
        <CompletedPartAnchorCard
          titleNl={`${part.titleNl} (Deel ${part.partNumber})`}
          subtitleNl={part.isBeforeStart ? BEFORE_START_LABEL_NL : buildPartMilestoneSubtitle(part)}
          isBeforeStart={part.isBeforeStart}
          onExpand={() => setManualExpanded(true)}
        />
      </View>
    );
  }

  return (
    <View
      style={styles.partWrap}
      onLayout={(e) => onMeasurePartLayout?.(part.partNumber, e.nativeEvent.layout.y)}
    >
      <View style={styles.partHeaderRow}>
        <Text style={[styles.partHeader, { color: theme.primaryText }]}>{part.headerNl}</Text>
        {isAnchorByDefault && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setManualExpanded(false);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: true }}
            aria-expanded
            accessibilityLabel={`Deel ${part.partNumber}: ${part.titleNl} inklappen`}
            hitSlop={15}
            style={styles.collapseBtn}
          >
            <Text style={[styles.collapseBtnText, { color: theme.textSecondary }]}>Inklappen</Text>
            <ChevronUp size={14} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      {part.phases.map((phaseSummary) => (
        <LearnPathPhaseSection
          key={phaseSummary.phase.id}
          phaseSummary={phaseSummary}
          activeLessonId={activeLessonId}
          activePhaseExamKey={activePhaseExamKey}
          isScriptGateActive={isScriptGateActive}
          completedStories={completedStories}
          onTapChapter={onTapChapter}
          onTapChapterStory={onTapChapterStory}
          onTapPhaseExam={onTapPhaseExam}
          renderChapterExtras={renderChapterExtras}
          openScriptOrder={openScriptOrder}
          onMeasurePhaseLayout={handleMeasurePhase}
          onMeasureActiveRow={handleMeasureActiveRow}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  partWrap: {
    marginBottom: 8,
  },
  partHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    paddingLeft: 4,
  },
  partHeader: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  collapseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  collapseBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});
