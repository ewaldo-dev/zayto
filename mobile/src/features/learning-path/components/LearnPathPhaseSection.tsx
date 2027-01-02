import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Award, Check, ChevronDown, ChevronUp, Lock } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { ChapterStoryProgress } from "../../../core/db/repositories";
import { BEFORE_START_LABEL_NL } from "../../../engine/chapterCountsFormatter";
import { getDisplayPhaseNumber } from "../../../engine/learningPathMeta";
import { PhaseChapter, PhaseProgressSummary } from "../../../engine/learningProgress";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { Pill } from "@suryoye-ui";
import type { ChapterStoryDefinition } from "../../chapter-story/model/chapterStoryCurriculum";
import { shouldCollapsePhaseByDefault } from "../engine/learnPathLayoutModel";
import {
  buildChapterNodeModel,
  buildCollapsedPhaseAccessibilityLabel,
  buildCollapsedPhaseScoreText,
  resolvePhaseLockedForDisplay,
  splitPhaseIntoBlocks,
} from "../engine/learnPathPhaseModel";
import { ActivePathCard } from "./ActivePathCard";
import { buildPhaseExamActiveCardModel } from "./activePathCardModel";
import { LearnPathChapterNode } from "./LearnPathChapterNode";
import type { RenderScriptStops } from "./LearnPathScriptRows";
import { PathBlockHeader } from "./PathBlockHeader";
import { PathRailNodeProps, PathStopRow } from "./PathRailNode";
import { PathExamLockedMeta, PathRow, PathRowTag } from "./PathRow";

interface LearnPathPhaseSectionProps {
  phaseSummary: PhaseProgressSummary;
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
  /** Draws the script steps after a chapter, when they stand between the chapters. */
  renderScriptStops?: RenderScriptStops;
  openScriptOrder?: number | null;
  onMeasurePhaseLayout?: (phaseId: number, y: number) => void;
  onMeasureActiveRow?: (phaseId: number, y: number, height: number) => void;
}

/**
 * Renders a single curriculum phase on the Learning Path rail.
 * Phases with a passed exam or before the start point collapse by default into a compact summary row and expand on tap.
 * Passed chapter rows use compressed spacing and softer contrast so the active card stands out.
 */
export const LearnPathPhaseSection: React.FC<LearnPathPhaseSectionProps> = ({
  phaseSummary,
  activeLessonId,
  activePhaseExamKey,
  isScriptGateActive,
  completedStories,
  onTapChapter,
  onTapChapterStory,
  onTapPhaseExam,
  renderScriptStops,
  openScriptOrder = null,
  onMeasurePhaseLayout,
  onMeasureActiveRow,
}) => {
  const theme = useSuryoyeTheme();
  const {
    phase,
    lessons: phaseLessons,
    phaseExamKey,
    phaseExamPassed: phasePassed,
    phaseExamNeedsRemediation,
    phaseExamBestScore,
    allChaptersPassed,
    isBeforeStart = false,
    isPhaseUnlocked,
    isPhaseExamUnlocked,
    isPhaseExamEarly,
    phaseExamLockMessageNl,
  } = phaseSummary;

  const displayPhaseNum = getDisplayPhaseNumber(phase.id);
  const isPhaseLockedForDisplay = resolvePhaseLockedForDisplay(
    phase.id,
    isPhaseUnlocked,
    isScriptGateActive
  );
  const isPhaseExamActive = activePhaseExamKey === phaseExamKey;
  const lastPhaseLessonId = phaseLessons[phaseLessons.length - 1]?.id ?? "";

  const isCollapsedByDefault = shouldCollapsePhaseByDefault(
    phaseSummary,
    activeLessonId,
    activePhaseExamKey,
    openScriptOrder
  );
  const [manualExpanded, setManualExpanded] = useState(false);
  const isExpanded = !isCollapsedByDefault || manualExpanded;

  if (!isExpanded) {
    const scoreText = isBeforeStart
      ? BEFORE_START_LABEL_NL
      : buildCollapsedPhaseScoreText(phaseSummary);
    return (
      <View
        style={styles.collapsedPhaseWrap}
        onLayout={(e) => onMeasurePhaseLayout?.(phase.id, e.nativeEvent.layout.y)}
      >
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setManualExpanded(true);
          }}
          accessible
          accessibilityRole="button"
          accessibilityState={{ expanded: false }}
          aria-expanded={false}
          accessibilityLabel={buildCollapsedPhaseAccessibilityLabel(
            displayPhaseNum,
            phase.title,
            scoreText
          )}
          style={({ pressed }) => [
            styles.collapsedPhaseRow,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          {!isBeforeStart && (
            <View style={[styles.nodeCompactDone, { backgroundColor: theme.olive }]}>
              <Check size={11} color={theme.onOlive} strokeWidth={3} />
            </View>
          )}
          <View style={styles.collapsedPhaseTextWrap}>
            <Text style={[styles.collapsedPhaseTitle, { color: theme.textPrimary }]}>
              Fase {displayPhaseNum}: {phase.title}
            </Text>
            {isBeforeStart ? (
              <Pill label={scoreText} tone="neutral" size="xs" style={styles.statusPill} />
            ) : (
              <Text style={[styles.collapsedPhaseMeta, { color: theme.oliveText }]}>
                {scoreText}
              </Text>
            )}
          </View>
          <ChevronDown size={15} color={theme.textMuted} />
        </Pressable>
      </View>
    );
  }

  const blocks = splitPhaseIntoBlocks(phaseLessons);
  const isLearnerInPhase =
    isPhaseExamActive || phaseLessons.some((lesson) => lesson.id === activeLessonId);
  const showBlockHeaders = isLearnerInPhase && !phasePassed && blocks.length > 1;
  const isEarly = isPhaseExamEarly && !phaseExamNeedsRemediation;
  const examTopConnector: PathRailNodeProps["topConnector"] = allChaptersPassed
    ? "completed"
    : "default";

  const examRail: PathRailNodeProps = isPhaseExamActive
    ? {
        variant: "active",
        tone: phaseExamNeedsRemediation ? "terracotta" : "saffron",
        icon: phaseExamNeedsRemediation ? (
          <Lock size={12} color={theme.onTerracotta} />
        ) : (
          <Award size={13} color={theme.onSaffron} />
        ),
        topConnector: examTopConnector,
        bottomConnector: "hidden",
      }
    : phasePassed
      ? {
          variant: "done",
          icon: <Award size={11} color={theme.onOlive} />,
          topConnector: examTopConnector,
          bottomConnector: "hidden",
        }
      : allChaptersPassed
        ? {
            variant: "examReady",
            icon: <Award size={13} color={theme.onSaffron} />,
            topConnector: examTopConnector,
            bottomConnector: "hidden",
          }
        : {
            variant: "idle",
            icon: <Award size={13} color={theme.textMuted} />,
            topConnector: examTopConnector,
            bottomConnector: "hidden",
          };

  const handlePressPhaseExam = () =>
    onTapPhaseExam(
      phaseExamKey,
      isPhaseExamUnlocked,
      phaseExamLockMessageNl,
      phaseExamNeedsRemediation,
      lastPhaseLessonId
    );

  const examTrailing = phasePassed ? (
    <PathRowTag label={`${phaseExamBestScore ?? 100}%`} tone="olive" compact />
  ) : phaseExamNeedsRemediation ? (
    <PathRowTag label="Fouten" tone="terracotta" />
  ) : isEarly ? undefined : isPhaseExamUnlocked ? (
    <PathRowTag label="Start" tone="primary" />
  ) : (
    <PathExamLockedMeta />
  );

  return (
    <View
      style={styles.phaseSection}
      onLayout={(e) => onMeasurePhaseLayout?.(phase.id, e.nativeEvent.layout.y)}
    >
      <View style={styles.phaseLabelRow}>
        <Text style={[styles.phaseLabel, { color: theme.textMuted }]}>
          FASE {displayPhaseNum}: {phase.title.toUpperCase()}
        </Text>
        {isPhaseLockedForDisplay && (
          <Pill
            label="Vergrendeld"
            tone="neutral"
            size="xs"
            leadingIcon={<Lock size={10} color={theme.textMuted} />}
          />
        )}
        {isBeforeStart && <Pill label={BEFORE_START_LABEL_NL} tone="neutral" size="xs" />}
        {isCollapsedByDefault && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setManualExpanded(false);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: true }}
            aria-expanded
            accessibilityLabel={`Fase ${displayPhaseNum}: ${phase.title} inklappen`}
            hitSlop={15}
            style={styles.collapsePhaseBtn}
          >
            <Text style={[styles.collapsePhaseText, { color: theme.textSecondary }]}>
              Inklappen
            </Text>
            <ChevronUp size={13} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      {blocks.map((block, blockIdx) => {
        const nodes = block.map((lesson, idx) =>
          buildChapterNodeModel({
            lesson,
            isFirst: blockIdx === 0 && idx === 0,
            activeLessonId,
            completedStories,
          })
        );
        return (
          <React.Fragment key={block[0].id}>
            {showBlockHeaders && <PathBlockHeader blockNumber={blockIdx + 1} chapters={nodes} />}
            {nodes.map((node) => (
              <React.Fragment key={node.lesson.id}>
                <LearnPathChapterNode
                  model={node}
                  phaseId={phase.id}
                  onTapChapter={onTapChapter}
                  onTapChapterStory={onTapChapterStory}
                  onMeasureActiveRow={onMeasureActiveRow}
                />
                {renderScriptStops?.(node.lesson.orderIndex, node.isPassed, (e) =>
                  onMeasureActiveRow?.(
                    phase.id,
                    e.nativeEvent.layout.y,
                    e.nativeEvent.layout.height
                  )
                )}
              </React.Fragment>
            ))}
          </React.Fragment>
        );
      })}

      <PathStopRow
        rail={examRail}
        compact={phasePassed}
        onLayout={
          isPhaseExamActive
            ? (e) =>
                onMeasureActiveRow?.(phase.id, e.nativeEvent.layout.y, e.nativeEvent.layout.height)
            : undefined
        }
      >
        {isPhaseExamActive ? (
          <ActivePathCard
            model={buildPhaseExamActiveCardModel({
              displayPhaseNum,
              phaseTitle: phase.title,
              needsRemediation: phaseExamNeedsRemediation,
            })}
            onPress={handlePressPhaseExam}
          />
        ) : (
          <PathRow
            title={`Fasetoets ${displayPhaseNum}: ${phase.title}`}
            subtitle={isEarly && !isBeforeStart ? "Eerder doen" : undefined}
            titleTone={phasePassed ? "olive" : isPhaseExamUnlocked ? "primary" : "muted"}
            density={phasePassed ? "compact" : "default"}
            dimmed={!isPhaseExamUnlocked}
            trailing={examTrailing}
            onPress={handlePressPhaseExam}
          />
        )}
      </PathStopRow>
    </View>
  );
};

const styles = StyleSheet.create({
  collapsedPhaseWrap: {
    marginBottom: 10,
  },
  collapsedPhaseRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 9,
  },
  nodeCompactDone: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  collapsedPhaseTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  collapsedPhaseTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 18,
  },
  collapsedPhaseMeta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    lineHeight: 15,
  },
  statusPill: {
    alignSelf: "flex-start",
  },
  phaseSection: {
    marginBottom: 18,
  },
  phaseLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
    paddingLeft: 4,
  },
  phaseLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.2,
    flexShrink: 1,
    minWidth: 0,
  },
  collapsePhaseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginLeft: "auto",
  },
  collapsePhaseText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
});
