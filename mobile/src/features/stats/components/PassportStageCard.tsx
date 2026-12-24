import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { ChevronDown, ChevronRight, Lock } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  ScriptMasteryBreakdown,
  StruggleWordItem,
  VocabularyBreakdown,
} from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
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
  onPracticeStruggles: () => void;
  onOpenLearnPath: () => void;
}

const PassportSealSvg: React.FC<{ size?: number }> = ({ size = 30 }) => {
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
  onPracticeStruggles,
  onOpenLearnPath,
}) => {
  const theme = useSuryoyeTheme();
  const isCompleted = stage.status === "completed";
  const isActive = stage.status === "active";
  const isUpcoming = stage.status === "upcoming";

  const borderColor = isActive ? theme.primary : theme.border;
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
        {
          backgroundColor: isUpcoming ? theme.surface : theme.surfaceElevated,
          borderColor,
          opacity: isUpcoming ? 0.82 : 1,
        },
      ]}
    >
      <Pressable
        onPress={() => {
          if (isUpcoming) return;
          Haptics.selectionAsync();
          onToggleExpand();
        }}
        disabled={isUpcoming}
        accessible
        accessibilityRole={isUpcoming ? "none" : "button"}
        accessibilityLabel={`${stage.titleNl}, ${stage.cefrLabel}, ${stage.summaryMetaNl}${
          isCompleted && stage.stampLabelNl ? `, ${stage.stampLabelNl}` : ""
        }`}
        style={styles.headerRow}
      >
        {isCompleted ? (
          <PassportSealSvg />
        ) : isUpcoming ? (
          <View style={[styles.upcomingIcon, { backgroundColor: theme.surfaceElevated }]}>
            <Lock size={14} color={theme.textMuted} />
          </View>
        ) : (
          <View style={[styles.activeDot, { backgroundColor: theme.primary }]} />
        )}

        <View style={styles.titleCol}>
          <Text
            style={[
              styles.stageTitle,
              { color: isUpcoming ? theme.textSecondary : theme.textPrimary },
            ]}
          >
            {stage.titleNl}
          </Text>
          <View style={styles.metaRow}>
            <View
              style={[
                styles.cefrPill,
                { backgroundColor: isActive ? theme.primarySoft : theme.surface },
              ]}
            >
              <Text
                style={[
                  styles.cefrText,
                  { color: isActive ? theme.primaryText : theme.textSecondary },
                ]}
              >
                {stage.cefrLabel}
              </Text>
            </View>
            <Text style={[styles.stageMeta, { color: theme.textMuted }]}>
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
            {expanded ? (
              <ChevronDown size={18} color={theme.textMuted} />
            ) : (
              <ChevronRight size={18} color={theme.textMuted} />
            )}
          </View>
        )}
      </Pressable>

      {expanded && stage.kind === "script" && (
        <View style={[styles.body, { borderTopColor: theme.border }]}>
          <ScriptInkMosaicSection
            mastery={scriptMastery}
            groups={inkGroups}
            lessonsDone={stage.scriptLessonsDone}
            lessonsTotal={stage.scriptLessonsTotal}
            onPracticeWeakAll={onPracticeWeakAll}
            onPracticeSingleWeak={onPracticeSingleWeak}
            onOpenAlphabet={onOpenAlphabet}
          />
        </View>
      )}

      {expanded && stage.kind === "cefr_phase" && stage.phaseSummary && (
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
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginHorizontal: 4,
  },
  upcomingIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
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
  cefrPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    flexShrink: 0,
  },
  cefrText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
  },
  stageMeta: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    flexShrink: 1,
    minWidth: 0,
  },
  rightCol: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  },
  stampBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    flexShrink: 0,
  },
  stampText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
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
    justifyContent: "space-between",
    alignItems: "center",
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
  },
  vocabTrack: {
    height: 10,
    borderRadius: 999,
    overflow: "hidden",
    flexDirection: "row",
  },
  vocabSegment: {
    height: "100%",
  },
  vocabLegend: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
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
