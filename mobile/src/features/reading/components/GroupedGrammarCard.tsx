import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen, Eye, EyeOff, HelpCircle, Sparkles } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP } from "../../../components/suryoye-ui/Pill";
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
import { ExerciseEvalRow } from "./ExerciseEvalRow";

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
          <Pill
            label={exercise.taskLabelNl || "Grammatica"}
            size="xs"
            tone="primary"
            uppercase
          />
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
                <Pill
                  key={`${exercise.id}_term_${termKey}`}
                  label={`${def.suraytLat} (${def.labelNl})`}
                  size="sm"
                  tone="neutral"
                  bordered
                  haptic
                  hitSlop={PILL_ROW_HIT_SLOP}
                  onPress={() => onOpenGrammarTerm(termKey)}
                  leadingIcon={<HelpCircle size={11} color={theme.primaryText} />}
                />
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
                <Pill
                  label={isRevealed ? "Verberg antwoord" : "Toon antwoord"}
                  size="sm"
                  tone={isRevealed ? "primary" : "elevated"}
                  bordered
                  selected={isRevealed}
                  haptic
                  hitSlop={PILL_ROW_HIT_SLOP}
                  onPress={() => setRevealedKeys((prev) => ({ ...prev, [qKey]: !prev[qKey] }))}
                  leadingIcon={
                    isRevealed ? (
                      <EyeOff size={12} color={theme.primaryText} />
                    ) : (
                      <Eye size={12} color={theme.textSecondary} />
                    )
                  }
                />

                {hasHint && (
                  <Pill
                    label={`Deel ${(row.hintParagraphIndex ?? 0) + 1}`}
                    size="sm"
                    tone="elevated"
                    bordered
                    haptic
                    hitSlop={PILL_ROW_HIT_SLOP}
                    onPress={() => onOpenStoryParagraph(row.hintParagraphIndex as number)}
                    leadingIcon={<BookOpen size={12} color={theme.primaryText} />}
                  />
                )}
              </View>

              {isRevealed && renderAnswerBlock(row, qKey, false)}

              {(isRevealed || Boolean(status)) && (
                <View style={[styles.evalDivider, { borderTopColor: theme.border }]}>
                  <ExerciseEvalRow status={status} onSelect={(next) => onSetStatus(qKey, next)} />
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
  termRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 },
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
  evalDivider: {
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
