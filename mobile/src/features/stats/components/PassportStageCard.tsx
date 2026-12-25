import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { ChevronDown, ChevronRight, Lock } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { PressableScale } from "../../../components/suryoye-ui/PressableScale";
import {
  ScriptMasteryBreakdown,
  StruggleWordItem,
  VocabularyBreakdown,
} from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { CARD_SHADOW, LETTER_SPACING, RADII, SPACING, TABULAR_NUMS } from "../../../theme/tokens";
import { SURAYT_FONTS } from "../../../theme/typography";
import { InkMosaicGroup, PassportStageItem } from "../model/statsModel";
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
const ACTIVE_RING_R = 13;
const ACTIVE_RING_CIRCUMFERENCE = 2 * Math.PI * ACTIVE_RING_R;

const PassportSealSvg: React.FC<{ size?: number }> = ({ size = 32 }) => {
  const theme = useSuryoyeTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Circle
        cx={18}
        cy={18}
        r={16}
        fill={theme.oliveSoft}
        stroke={theme.olive}
        strokeWidth={1.6}
      />
      <Circle
        cx={18}
        cy={18}
        r={12.5}
        fill="none"
        stroke={theme.olive}
        strokeWidth={1}
        strokeDasharray="2.5 2.5"
        opacity={0.75}
      />
      <Path
        d="M12.5 18.5 L16.2 22.2 L23.8 14.2"
        stroke={theme.olive}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
};

const ActiveProgressRingSvg: React.FC<{ ratio: number }> = ({ ratio }) => {
  const theme = useSuryoyeTheme();
  const clamped = Math.max(0.08, Math.min(1, ratio));
  const dashOffset = ACTIVE_RING_CIRCUMFERENCE * (1 - clamped);
  return (
    <Svg width={32} height={32} viewBox="0 0 32 32">
      <Circle
        cx={16}
        cy={16}
        r={ACTIVE_RING_R}
        stroke={theme.primarySoft}
        strokeWidth={2.8}
        fill="none"
      />
      <Circle
        cx={16}
        cy={16}
        r={ACTIVE_RING_R}
        stroke={theme.primary}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeDasharray={`${ACTIVE_RING_CIRCUMFERENCE} ${ACTIVE_RING_CIRCUMFERENCE}`}
        strokeDashoffset={dashOffset}
        rotation={-90}
        origin="16, 16"
        fill="none"
      />
      <Circle cx={16} cy={16} r={3.5} fill={theme.primary} />
    </Svg>
  );
};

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
  const learnedWords = breakdown.learningCount + breakdown.reviewCount + breakdown.masteredCount;
  const inProgressWords = breakdown.learningCount + breakdown.reviewCount;
  const totalWords = Math.max(dictionaryWordCount, breakdown.total);
  const hasWords = totalWords > 0;
  const newWordsCount = hasWords ? Math.max(0, totalWords - learnedWords) : 0;
  const masteredPct = hasWords ? (breakdown.masteredCount / totalWords) * 100 : 0;
  const inProgressPct = hasWords ? (inProgressWords / totalWords) * 100 : 0;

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
      {isActive && <View style={[styles.activeAccentBar, { backgroundColor: theme.primary }]} />}

      <PressableScale
        onPress={() => {
          if (isUpcoming) return;
          void Haptics.selectionAsync();
          onToggleExpand();
        }}
        disabled={isUpcoming}
        showPressTint={!isUpcoming}
        activeScale={0.99}
        accessible
        accessibilityRole={isUpcoming ? "none" : "button"}
        accessibilityState={isUpcoming ? { disabled: true } : { expanded }}
        accessibilityLabel={`${stage.titleNl}, ${stage.summaryMetaNl}${
          isCompleted && stage.stampLabelNl ? `, ${stage.stampLabelNl}` : ""
        }`}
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
              <Lock size={14} color={theme.disabledText} />
            </View>
          ) : (
            <ActiveProgressRingSvg ratio={stage.progressRatio} />
          )}
        </View>

        <View style={styles.titleCol}>
          <Text
            style={[
              styles.stageTitle,
              { color: isUpcoming ? theme.disabledText : theme.textPrimary },
            ]}
          >
            {stage.titleNl}
          </Text>
          <View style={styles.metaRow}>
            <Text
              style={[
                styles.stageMeta,
                { color: isUpcoming ? theme.disabledText : theme.textMuted },
              ]}
            >
              {stage.summaryMetaNl}
            </Text>
            {isCompleted && stage.stampLabelNl && (
              <View style={[styles.stampBadge, { backgroundColor: theme.oliveSoft }]}>
                <Text style={[styles.stampText, { color: theme.oliveText }]}>
                  {stage.stampLabelNl}
                </Text>
              </View>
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
            shortcutMode={stage.scriptShortcut === true}
            onPracticeWeakAll={onPracticeWeakAll}
            onPracticeSingleWeak={onPracticeSingleWeak}
            onOpenAlphabet={onOpenAlphabet}
            onOpenAlphabetPractice={onOpenAlphabetPractice}
          />
        </View>
      )}

      {expanded && stage.kind === "phase" && stage.phaseSummary && (
        <View style={[styles.body, { borderTopColor: theme.border }]}>
          {/* Chapter progression within this phase */}
          <View style={styles.sectionBlock}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionLabel, { color: theme.textPrimary }]}>Hoofdstukken</Text>
              <Pressable onPress={onOpenLearnPath} hitSlop={8} style={styles.inlineLink}>
                <Text style={[styles.inlineLinkText, { color: theme.primaryText }]}>
                  Naar leerpad
                </Text>
                <ChevronRight size={14} color={theme.primaryText} />
              </Pressable>
            </View>

            <View style={styles.chapterSegments}>
              {stage.phaseSummary.lessons.map((lesson) => {
                const passed = lesson.chapterState === "passed";
                const inProg =
                  lesson.chapterState === "in_progress" ||
                  lesson.chapterState === "ready_for_exam" ||
                  lesson.chapterState === "needs_remediation";
                return (
                  <View
                    key={lesson.id}
                    style={[
                      styles.chapterSegment,
                      {
                        backgroundColor: passed
                          ? theme.olive
                          : inProg
                            ? theme.saffronIndicator
                            : theme.surface,
                      },
                    ]}
                  />
                );
              })}
            </View>
          </View>

          {/* Vocabulary mastery overview (active Part 2+ phase, or final phase when all completed) */}
          {stage.showVocabOverview && (
            <View
              style={[styles.sectionBlock, styles.vocabDivider, { borderTopColor: theme.border }]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.sectionLabel, { color: theme.textPrimary }]}>
                  Woordenschat
                </Text>
                {hasWords && (
                  <Text style={[styles.vocabMeta, { color: theme.textSecondary }]}>
                    {learnedWords} / {totalWords.toLocaleString("nl-NL")}
                  </Text>
                )}
              </View>

              {hasWords ? (
                <>
                  <View style={[styles.vocabTrack, { backgroundColor: theme.surface }]}>
                    {masteredPct > 0 && (
                      <View
                        style={[
                          styles.vocabSegment,
                          { width: `${masteredPct}%`, backgroundColor: theme.olive },
                        ]}
                      />
                    )}
                    {inProgressPct > 0 && (
                      <View
                        style={[
                          styles.vocabSegment,
                          { width: `${inProgressPct}%`, backgroundColor: theme.saffronIndicator },
                        ]}
                      />
                    )}
                  </View>

                  <View style={styles.vocabLegend}>
                    <View style={styles.vocabLegendItem}>
                      <View style={[styles.vocabDot, { backgroundColor: theme.olive }]} />
                      <Text style={[styles.vocabCount, { color: theme.textPrimary }]}>
                        {breakdown.masteredCount.toLocaleString("nl-NL")}
                      </Text>
                      <Text style={[styles.vocabCaption, { color: theme.textSecondary }]}>
                        Beheerst
                      </Text>
                    </View>

                    <View style={styles.vocabLegendItem}>
                      <View
                        style={[styles.vocabDot, { backgroundColor: theme.saffronIndicator }]}
                      />
                      <Text style={[styles.vocabCount, { color: theme.textPrimary }]}>
                        {inProgressWords.toLocaleString("nl-NL")}
                      </Text>
                      <Text style={[styles.vocabCaption, { color: theme.textSecondary }]}>
                        Aan het leren
                      </Text>
                    </View>

                    <View style={styles.vocabLegendItem}>
                      <View style={[styles.vocabDot, { backgroundColor: theme.border }]} />
                      <Text style={[styles.vocabCount, { color: theme.textPrimary }]}>
                        {newWordsCount.toLocaleString("nl-NL")}
                      </Text>
                      <Text style={[styles.vocabCaption, { color: theme.textSecondary }]}>
                        Nieuw
                      </Text>
                    </View>
                  </View>
                </>
              ) : (
                <Text style={[styles.emptyVocabText, { color: theme.textSecondary }]}>
                  Nog geen woorden beschikbaar. Zodra de woordenlijst is geladen, zie je hier je
                  voortgang.
                </Text>
              )}
            </View>
          )}

          {/* Struggle words embedded inside the active/final Part 2+ stage */}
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
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.card,
    padding: SPACING.cardPadding,
    marginBottom: SPACING.cardGap,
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
  stampBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    flexShrink: 0,
  },
  stampText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: LETTER_SPACING.badge,
    fontVariant: [...TABULAR_NUMS],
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
  rowBetween: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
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
  vocabMeta: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    fontVariant: [...TABULAR_NUMS],
  },
  vocabTrack: {
    height: 10,
    borderRadius: RADII.pill,
    overflow: "hidden",
    flexDirection: "row",
  },
  vocabSegment: {
    height: "100%",
  },
  vocabLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    columnGap: 8,
    rowGap: 6,
  },
  vocabLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  vocabDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  vocabCount: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    fontVariant: [...TABULAR_NUMS],
  },
  vocabCaption: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
  },
  emptyVocabText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 20,
  },
});
