import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type {
  ExerciseQuestionStatus,
  ExerciseRowItem,
  LessonExerciseItem,
  ReadingScriptMode,
} from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { getGrammarTermDefinition } from "../model/grammarTermGlossary";
import {
  ExerciseFilterMode,
  extractRowScripts,
  isTrackableExerciseRow,
} from "../model/readingExerciseModel";

interface GroupedGrammarCardProps {
  exercise: LessonExerciseItem;
  progressMap: Record<string, ExerciseQuestionStatus>;
  filterMode: ExerciseFilterMode;
  scriptMode: ReadingScriptMode;
  showAllNl: boolean;
  onSetStatus: (qKey: string, nextStatus: ExerciseQuestionStatus) => void;
  onOpenStoryParagraph: (paraIndex: number) => void;
  onOpenGrammarTerm: (termKey: string) => void;
}

/**
 * Single Gestalt container for a Section B grammar exercise.
 * Combines the bilingual instruction, tappable grammar-term glossary chips,
 * a clearly badged worked example, and 100% vertical interactive sub-item rows
 * (zero horizontal table scrolling, zero empty workbook cells).
 */
export const GroupedGrammarCard: React.FC<GroupedGrammarCardProps> = ({
  exercise,
  progressMap,
  filterMode,
  scriptMode,
  showAllNl,
  onSetStatus,
  onOpenStoryParagraph,
  onOpenGrammarTerm,
}) => {
  const theme = useSuryoyeTheme();
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  const exampleRow = exercise.items.find((it) => it.isExample) ?? null;
  const visibleRows: { row: ExerciseRowItem; rIdx: number }[] = [];
  exercise.items.forEach((row, rIdx) => {
    if (!isTrackableExerciseRow(row)) return;
    const qKey = `${exercise.id}_${rIdx}`;
    if (filterMode === "practice" && progressMap[qKey] !== "practice") return;
    visibleRows.push({ row, rIdx });
  });

  if (visibleRows.length === 0) return null;

  const showLatin = scriptMode === "both" || scriptMode === "latin";
  const showSerto = scriptMode === "both" || scriptMode === "serto";

  const renderAnswerBlock = (row: ExerciseRowItem, keyPrefix: string, isExampleBox = false) => {
    const hasFields = Boolean(row.answerFields && row.answerFields.length > 0);
    const hasPlain = Boolean(row.answerNl || row.answerLat || row.answerSerto);
    if (!hasFields && !hasPlain) return null;

    return (
      <View
        style={[
          styles.answerBox,
          {
            backgroundColor: isExampleBox ? theme.surfaceElevated : theme.oliveSoft,
            borderColor: isExampleBox ? theme.border : theme.olive,
          },
        ]}
      >
        {!isExampleBox && (
          <Text style={[styles.answerTitle, { color: theme.oliveText }]}>Antwoordsleutel</Text>
        )}

        {hasFields &&
          row.answerFields!.map((field, fIdx) => (
            <View key={`${keyPrefix}_af_${fIdx}`} style={styles.fieldRow}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                {field.labelNl}:
              </Text>
              {showLatin && Boolean(field.latin) && (
                <Text style={[styles.fieldLat, { color: theme.textPrimary }]}>{field.latin}</Text>
              )}
              {showSerto && Boolean(field.serto) && (
                <Text style={[styles.fieldSerto, { color: theme.textPrimary }]}>
                  {padSertoText(field.serto!)}
                </Text>
              )}
              {showAllNl && Boolean(field.noteNl) && (
                <Text style={[styles.fieldNote, { color: theme.textSecondary }]}>
                  ({field.noteNl})
                </Text>
              )}
            </View>
          ))}

        {!hasFields && showLatin && Boolean(row.answerLat) && (
          <Text style={[styles.fieldLat, { color: theme.textPrimary }]}>{row.answerLat}</Text>
        )}
        {!hasFields && showSerto && Boolean(row.answerSerto) && (
          <Text style={[styles.fieldSerto, { color: theme.textPrimary }]}>
            {padSertoText(row.answerSerto!)}
          </Text>
        )}
        {Boolean(row.answerNl) && (
          <Text style={[styles.answerNl, { color: theme.textPrimary }]}>{row.answerNl}</Text>
        )}
      </View>
    );
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      <View style={styles.headerBlock}>
        <View style={styles.badgeRow}>
          <View style={[styles.taskBadge, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.taskBadgeText, { color: theme.primaryText }]}>
              {exercise.taskLabelNl || "Grammatica"}
            </Text>
          </View>
          <Text style={[styles.countText, { color: theme.textMuted }]}>
            {visibleRows.length} {visibleRows.length === 1 ? "onderdeel" : "onderdelen"}
          </Text>
        </View>

        {showAllNl && Boolean(exercise.instructionNl) && (
          <Text style={[styles.instructionNl, { color: theme.textPrimary }]}>
            {exercise.instructionNl}
          </Text>
        )}

        {showLatin && Boolean(exercise.promptLat) && (
          <Text style={[styles.promptLat, { color: theme.textSecondary }]}>
            {exercise.promptLat}
          </Text>
        )}

        {showSerto && Boolean(exercise.promptSerto) && (
          <Text style={[styles.promptSerto, { color: theme.textSecondary }]}>
            {padSertoText(exercise.promptSerto!)}
          </Text>
        )}

        {exercise.grammarTerms && exercise.grammarTerms.length > 0 && (
          <View style={styles.termRow}>
            {exercise.grammarTerms.map((termKey) => {
              const def = getGrammarTermDefinition(termKey);
              if (!def) return null;
              return (
                <Pressable
                  key={`${exercise.id}_term_${termKey}`}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onOpenGrammarTerm(termKey);
                  }}
                  style={[
                    styles.termChip,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <HelpCircle size={11} color={theme.primaryText} />
                  <Text style={[styles.termChipText, { color: theme.textPrimary }]}>
                    {def.suraytLat} ({def.labelNl})
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {exampleRow && (
        <View
          style={[styles.exampleBox, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <View style={styles.exampleBadgeRow}>
            <Sparkles size={12} color={theme.primaryText} />
            <Text style={[styles.exampleBadgeText, { color: theme.primaryText }]}>Voorbeeld</Text>
          </View>

          {(() => {
            const exScripts = extractRowScripts(exampleRow.cells);
            return (
              <View style={styles.promptPair}>
                {showLatin && Boolean(exScripts.latin) && (
                  <Text style={[styles.itemLat, { color: theme.textPrimary }]}>
                    {exScripts.latin}
                  </Text>
                )}
                {showSerto && Boolean(exScripts.serto) && (
                  <Text style={[styles.itemSerto, { color: theme.textPrimary }]}>
                    {padSertoText(exScripts.serto)}
                  </Text>
                )}
              </View>
            );
          })()}

          {renderAnswerBlock(exampleRow, `${exercise.id}_ex`, true)}

          {showAllNl && Boolean(exampleRow.exampleExplanationNl) && (
            <Text style={[styles.exampleExplanation, { color: theme.textSecondary }]}>
              {exampleRow.exampleExplanationNl}
            </Text>
          )}
        </View>
      )}

      <View style={styles.itemsList}>
        {visibleRows.map(({ row, rIdx }) => {
          const qKey = `${exercise.id}_${rIdx}`;
          const status = progressMap[qKey];
          const isRevealed = Boolean(revealedKeys[qKey]);
          const scripts = extractRowScripts(row.cells);
          const hasHint = typeof row.hintParagraphIndex === "number";

          return (
            <View
              key={qKey}
              style={[
                styles.subCard,
                {
                  backgroundColor: theme.surface,
                  borderColor:
                    status === "understood"
                      ? theme.olive
                      : status === "practice"
                        ? theme.primary
                        : theme.border,
                },
              ]}
            >
              <View style={styles.promptPair}>
                {showLatin && Boolean(scripts.latin) && (
                  <Text style={[styles.itemLat, { color: theme.textPrimary }]}>
                    {scripts.latin}
                  </Text>
                )}
                {showSerto && Boolean(scripts.serto) && (
                  <Text style={[styles.itemSerto, { color: theme.textPrimary }]}>
                    {padSertoText(scripts.serto)}
                  </Text>
                )}
                {showAllNl && Boolean(row.questionNl) && (
                  <Text style={[styles.itemNl, { color: theme.textSecondary }]}>
                    {row.questionNl}
                  </Text>
                )}
              </View>

              <View style={styles.subActionRow}>
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setRevealedKeys((prev) => ({ ...prev, [qKey]: !prev[qKey] }));
                  }}
                  style={[
                    styles.actionChip,
                    {
                      backgroundColor: isRevealed ? theme.primarySoft : theme.surfaceElevated,
                      borderColor: isRevealed ? theme.primary : theme.border,
                    },
                  ]}
                >
                  {isRevealed ? (
                    <EyeOff size={12} color={theme.primaryText} />
                  ) : (
                    <Eye size={12} color={theme.textSecondary} />
                  )}
                  <Text
                    style={[
                      styles.actionChipText,
                      { color: isRevealed ? theme.primaryText : theme.textSecondary },
                    ]}
                  >
                    {isRevealed ? "Verberg antwoord" : "Toon antwoord"}
                  </Text>
                </Pressable>

                {hasHint && (
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      onOpenStoryParagraph(row.hintParagraphIndex as number);
                    }}
                    style={[
                      styles.actionChip,
                      { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                    ]}
                  >
                    <BookOpen size={12} color={theme.primaryText} />
                    <Text style={[styles.actionChipText, { color: theme.primaryText }]}>
                      Deel {(row.hintParagraphIndex ?? 0) + 1}
                    </Text>
                  </Pressable>
                )}
              </View>

              {isRevealed && renderAnswerBlock(row, qKey, false)}

              {(isRevealed || Boolean(status)) && (
                <View style={[styles.evalRow, { borderTopColor: theme.border }]}>
                  <Pressable
                    onPress={() => onSetStatus(qKey, "understood")}
                    style={[
                      styles.evalBtn,
                      {
                        backgroundColor:
                          status === "understood" ? theme.oliveSoft : theme.surfaceElevated,
                        borderColor: status === "understood" ? theme.olive : theme.border,
                      },
                    ]}
                  >
                    <CheckCircle2
                      size={13}
                      color={status === "understood" ? theme.oliveText : theme.textMuted}
                    />
                    <Text
                      style={[
                        styles.evalText,
                        { color: status === "understood" ? theme.oliveText : theme.textSecondary },
                      ]}
                    >
                      Begrepen
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => onSetStatus(qKey, "practice")}
                    style={[
                      styles.evalBtn,
                      {
                        backgroundColor:
                          status === "practice" ? theme.primarySoft : theme.surfaceElevated,
                        borderColor: status === "practice" ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <RotateCcw
                      size={13}
                      color={status === "practice" ? theme.primaryText : theme.textMuted}
                    />
                    <Text
                      style={[
                        styles.evalText,
                        { color: status === "practice" ? theme.primaryText : theme.textSecondary },
                      ]}
                    >
                      Nog oefenen
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  headerBlock: { gap: 6 },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  taskBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  taskBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  countText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11.5 },
  instructionNl: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14.5, lineHeight: 21 },
  promptLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12.5, lineHeight: 18 },
  promptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 19,
    lineHeight: 32,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  termRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  termChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  termChipText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11 },
  exampleBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  exampleBadgeRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  exampleBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  exampleExplanation: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  itemsList: { gap: 10 },
  subCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 9,
  },
  promptPair: { gap: 3 },
  itemLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, lineHeight: 20 },
  itemSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  itemNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12.5, lineHeight: 18 },
  subActionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  answerBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 6,
  },
  answerTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  fieldRow: { gap: 2 },
  fieldLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  fieldLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5, lineHeight: 19 },
  fieldSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 19,
    lineHeight: 32,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  fieldNote: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17 },
  answerNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
  evalRow: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  evalBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 9,
    borderWidth: 1,
    paddingVertical: 7,
  },
  evalText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
});
