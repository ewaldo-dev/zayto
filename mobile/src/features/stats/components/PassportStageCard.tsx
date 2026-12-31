import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronRight, Lock } from "lucide-react-native";
import { Pill, PressableScale, SectionHeader } from "@suryoye-ui";
import {
  ScriptMasteryBreakdown,
  StruggleWordItem,
  VocabularyBreakdown,
} from "../../../core/db/repositories";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { CARD_SHADOW, RADII, SPACING, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { InkMosaicGroup, PassportStageItem } from "../model/statsModel";
import { ActiveProgressRingSvg, PassportSealSvg } from "./PassportStageVisuals";
import { PassportVocabOverview } from "./PassportVocabOverview";
import { ScriptInkMosaicSection } from "./ScriptInkMosaicSection";
import { StruggleWordsCard } from "./StruggleWordsCard";

interface PassportStageCardProps {
  stage: PassportStageItem;
  expanded: boolean;
  onToggleExpand: () => void;
  scriptMastery: ScriptMasteryBreakdown;
  inkGroups: readonly InkMosaicGroup[];
  breakdown: VocabularyBreakdown;
  dictionaryWordCount: number;
  struggleWords: StruggleWordItem[];
  onPracticeWeakAll: () => void;
  onPracticeSingleWeak: (itemId: string) => void;
  onOpenAlphabet: () => void;
  onOpenAlphabetPractice: () => void;
  onPracticeStruggles: () => void;
  onOpenLearnPath: () => void;
}

const STATUS_SLOT_SIZE = 36;

export const PassportStageCard: React.FC<PassportStageCardProps> = ({
  stage,
  expanded,
  onToggleExpand,
  scriptMastery,
  inkGroups,
  breakdown,
  dictionaryWordCount,
  struggleWords,
  onPracticeWeakAll,
  onPracticeSingleWeak,
  onOpenAlphabet,
  onOpenAlphabetPractice,
  onPracticeStruggles,
  onOpenLearnPath,
}) => {
  const theme = useSuryoyeTheme();
  const isCompleted = stage.status === "completed";
  const isActive = stage.status === "active";
  const isUpcoming = stage.status === "upcoming";
  const borderColor = isActive ? theme.activeCardBorder : theme.border;

  return (
    <View
      style={[
        styles.card,
        !isUpcoming && CARD_SHADOW,
        {
          backgroundColor: isUpcoming ? theme.disabledSurface : theme.surfaceElevated,
          borderColor,
          borderWidth: isActive ? 1.5 : 1,
        },
      ]}
    >
      <View
        style={[styles.cardClip, { borderRadius: Math.max(0, RADII.card - (isActive ? 1.5 : 1)) }]}
      >
        {isActive && <View style={[styles.activeAccentBar, { backgroundColor: theme.primary }]} />}

        <PressableScale
          onPress={() => {
            if (isUpcoming) return;
            triggerSelectionHaptic();
            onToggleExpand();
          }}
          disabled={isUpcoming}
          showPressTint={!isUpcoming}
          activeScale={0.99}
          accessible
          accessibilityRole={isUpcoming ? "none" : "button"}
          accessibilityState={isUpcoming ? { disabled: true } : { expanded }}
          accessibilityLabel={`${stage.titleNl}, ${stage.summaryMetaNl}`}
          accessibilityValue={
            isCompleted && stage.stampLabelNl ? { text: stage.stampLabelNl } : undefined
          }
          style={styles.headerRow}
        >
          <View style={styles.statusSlot}>
            {isCompleted ? (
              <PassportSealSvg />
            ) : isUpcoming ? (
              <View
                style={[
                  styles.upcomingIcon,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                <Lock size={14} color={theme.textMuted} />
              </View>
            ) : (
              <ActiveProgressRingSvg ratio={stage.progressRatio} />
            )}
          </View>

          <View style={styles.titleCol}>
            <Text
              style={[
                styles.stageTitle,
                { color: isUpcoming ? theme.textMuted : theme.textPrimary },
              ]}
            >
              {stage.titleNl}
            </Text>
            <View style={styles.metaRow}>
              <Text style={[styles.stageMeta, { color: theme.textMuted }]}>
                {stage.summaryMetaNl}
              </Text>
              {isCompleted && stage.stampLabelNl && (
                <Pill size="xs" tone="olive" label={stage.stampLabelNl} />
              )}
            </View>
          </View>

          {!isUpcoming && (
            <View style={styles.rightCol}>
              <ChevronDown
                size={18}
                color={theme.textMuted}
                style={expanded ? styles.chevronExpanded : undefined}
              />
            </View>
          )}
        </PressableScale>

        {expanded && stage.kind === "script" && (
          <View style={[styles.body, { borderTopColor: theme.border }]}>
            <ScriptInkMosaicSection
              mastery={scriptMastery}
              groups={inkGroups}
              lessonsDone={stage.scriptLessonsDone}
              lessonsTotal={stage.scriptLessonsTotal}
              shortcutIntroNl={stage.scriptShortcutIntroNl}
              onPracticeWeakAll={onPracticeWeakAll}
              onPracticeSingleWeak={onPracticeSingleWeak}
              onOpenAlphabet={onOpenAlphabet}
              onOpenAlphabetPractice={onOpenAlphabetPractice}
            />
          </View>
        )}

        {expanded && stage.kind === "phase" && stage.phaseSummary && (
          <View style={[styles.body, { borderTopColor: theme.border }]}>
            <View style={styles.sectionBlock}>
              <SectionHeader
                variant="title"
                title="Hoofdstukken"
                right={
                  <Pressable
                    onPress={onOpenLearnPath}
                    hitSlop={14}
                    accessibilityRole="button"
                    accessibilityLabel="Naar leerpad"
                    style={styles.inlineLink}
                  >
                    <Text style={[styles.inlineLinkText, { color: theme.primaryText }]}>
                      Naar leerpad
                    </Text>
                    <ChevronRight size={14} color={theme.primaryText} />
                  </Pressable>
                }
              />

              <View style={styles.chapterSegments}>
                {stage.phaseSummary.lessons.map((lesson) => {
                  const passed = lesson.displayStatus === "passed";
                  const inProg =
                    lesson.displayStatus === "in_progress" ||
                    lesson.displayStatus === "ready_for_exam" ||
                    lesson.displayStatus === "needs_remediation";
                  return (
                    <View
                      key={lesson.id}
                      testID={`chapter-segment-${lesson.id}`}
                      style={[
                        styles.chapterSegment,
                        {
                          backgroundColor: passed
                            ? theme.olive
                            : inProg
                              ? theme.saffronIndicator
                              : theme.surface,
                        },
                        lesson.id === stage.activeLessonId && {
                          borderWidth: 1.5,
                          borderColor: theme.primaryIndicator,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            {stage.showVocabOverview && (
              <PassportVocabOverview
                breakdown={breakdown}
                dictionaryWordCount={dictionaryWordCount}
              />
            )}

            {stage.showVocabOverview && struggleWords.length > 0 && (
              <View style={[styles.vocabDivider, { borderTopColor: theme.border }]}>
                <StruggleWordsCard
                  struggleWords={struggleWords}
                  onPracticeStruggles={onPracticeStruggles}
                  embedded
                />
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    marginBottom: SPACING.cardGap,
    position: "relative",
  },
  cardClip: {
    padding: SPACING.cardPadding,
    overflow: "hidden",
    position: "relative",
  },
  activeAccentBar: {
    position: "absolute",
    left: 0,
    top: 14,
    bottom: 14,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderRadius: RADII.inner,
    marginHorizontal: -4,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  statusSlot: {
    width: STATUS_SLOT_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 1,
    flexShrink: 0,
  },
  upcomingIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
    rowGap: 4,
  },
  stageTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 20,
  },
  stageMeta: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    flexShrink: 1,
    minWidth: 0,
    fontVariant: [...TABULAR_NUMS],
  },
  rightCol: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 24,
    paddingTop: 4,
    flexShrink: 0,
  },
  chevronExpanded: {
    transform: [{ rotate: "180deg" }],
  },
  body: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  sectionBlock: {
    gap: 10,
  },
  vocabDivider: {
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inlineLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  inlineLinkText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  chapterSegments: {
    flexDirection: "row",
    gap: 6,
  },
  chapterSegment: {
    flex: 1,
    height: 8,
    borderRadius: 4,
  },
});
