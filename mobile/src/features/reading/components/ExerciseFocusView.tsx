import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type { ExerciseQuestionStatus, ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  computeNextFocusIndex,
  extractRowScripts,
  type ExerciseFilterMode,
  type TrackableExerciseItem,
} from "../model/readingExerciseModel";

interface ExerciseFocusViewProps {
  items: TrackableExerciseItem[];
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  progressMap: Record<string, ExerciseQuestionStatus>;
  filterMode: ExerciseFilterMode;
  scriptMode: ReadingScriptMode;
  showAllNl: boolean;
  onSetStatus: (qKey: string, nextStatus: ExerciseQuestionStatus) => void;
  onOpenStoryParagraph: (paraIndex: number) => void;
}

/**
 * Single-item focus mode for short mobile sessions: presents one exercise item
 * with its parent instruction context and keeps reveal/evaluation controls in the
 * bottom thumb zone (Fitts's Law).
 */
export const ExerciseFocusView: React.FC<ExerciseFocusViewProps> = ({
  items,
  activeIndex,
  onChangeIndex,
  progressMap,
  filterMode,
  scriptMode,
  showAllNl,
  onSetStatus,
  onOpenStoryParagraph,
}) => {
  const theme = useSuryoyeTheme();
  const [revealed, setRevealed] = useState(false);

  const safeIdx = Math.max(0, Math.min(items.length - 1, activeIndex));
  const current = items[safeIdx];
  const currentQKey = current?.qKey;
  const [prevQKey, setPrevQKey] = useState(currentQKey);

  if (prevQKey !== currentQKey) {
    setPrevQKey(currentQKey);
    setRevealed(false);
  }

  if (!current) {
    return (
      <View
        style={[
          styles.emptyBox,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          Geen oefeningen gevonden in deze weergave.
        </Text>
      </View>
    );
  }

  const { exercise, row, qKey } = current;
  const status = progressMap[qKey];
  const scripts = extractRowScripts(row.cells);
  const showLatin = scriptMode === "both" || scriptMode === "latin";
  const showSerto = scriptMode === "both" || scriptMode === "serto";
  const hasHint = typeof row.hintParagraphIndex === "number";

  const handleMarkAndAdvance = (nextStatus: ExerciseQuestionStatus) => {
    onSetStatus(qKey, nextStatus);
    const nextIdx = computeNextFocusIndex(safeIdx, items.length, filterMode);
    if (nextIdx !== safeIdx) {
      onChangeIndex(nextIdx);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.metaRow}>
        <Text style={[styles.counterText, { color: theme.primaryText }]}>
          Item {safeIdx + 1} van {items.length}
        </Text>
        <Text style={[styles.taskLabel, { color: theme.textSecondary }]}>
          {exercise.taskLabelNl || exercise.sectionTitleNl || "Oefening"}
        </Text>
      </View>

      <View
        style={[
          styles.focusCard,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor:
              status === "understood"
                ? theme.olive
                : status === "practice"
                  ? theme.primary
                  : theme.border,
          },
        ]}
      >
        {exercise.layout === "grouped" && showAllNl && Boolean(exercise.instructionNl) && (
          <View style={[styles.contextBanner, { backgroundColor: theme.surface }]}>
            <Text style={[styles.contextText, { color: theme.textSecondary }]}>
              {exercise.instructionNl}
            </Text>
          </View>
        )}

        <View style={styles.promptBlock}>
          {showLatin && Boolean(scripts.latin) && (
            <Text style={[styles.promptLat, { color: theme.textPrimary }]}>{scripts.latin}</Text>
          )}
          {showSerto && Boolean(scripts.serto) && (
            <Text style={[styles.promptSerto, { color: theme.textPrimary }]}>
              {padSertoText(scripts.serto)}
            </Text>
          )}
          {showAllNl && Boolean(row.questionNl) && (
            <Text style={[styles.promptNl, { color: theme.textSecondary }]}>{row.questionNl}</Text>
          )}
        </View>

        {row.subPrompts && row.subPrompts.length > 0 && (
          <View
            style={[
              styles.subPromptList,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {row.subPrompts.map((sp, idx) => (
              <View key={`${qKey}_sp_${idx}`} style={styles.subPromptRow}>
                {showLatin && Boolean(sp.latin) && (
                  <Text style={[styles.subPromptLat, { color: theme.textPrimary }]}>
                    {sp.latin}
                  </Text>
                )}
                {showSerto && Boolean(sp.serto) && (
                  <Text style={[styles.subPromptSerto, { color: theme.textPrimary }]}>
                    {padSertoText(sp.serto)}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {hasHint && (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onOpenStoryParagraph(row.hintParagraphIndex as number);
            }}
            style={[styles.hintBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <BookOpen size={13} color={theme.primaryText} />
            <Text style={[styles.hintBtnText, { color: theme.primaryText }]}>
              Bekijk in verhaal (deel {(row.hintParagraphIndex ?? 0) + 1})
            </Text>
          </Pressable>
        )}

        {revealed && (
          <View
            style={[
              styles.answerBox,
              { backgroundColor: theme.oliveSoft, borderColor: theme.olive },
            ]}
          >
            <Text style={[styles.answerLabel, { color: theme.oliveText }]}>Antwoord</Text>
            {row.answerFields &&
              row.answerFields.map((field, idx) => (
                <View key={`${qKey}_ff_${idx}`} style={styles.fieldRow}>
                  <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>
                    {field.labelNl}:
                  </Text>
                  {showLatin && Boolean(field.latin) && (
                    <Text style={[styles.fieldLat, { color: theme.textPrimary }]}>
                      {field.latin}
                    </Text>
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
            {(!row.answerFields || row.answerFields.length === 0) &&
              showLatin &&
              Boolean(row.answerLat) && (
                <Text style={[styles.fieldLat, { color: theme.textPrimary }]}>{row.answerLat}</Text>
              )}
            {(!row.answerFields || row.answerFields.length === 0) &&
              showSerto &&
              Boolean(row.answerSerto) && (
                <Text style={[styles.fieldSerto, { color: theme.textPrimary }]}>
                  {padSertoText(row.answerSerto!)}
                </Text>
              )}
            {Boolean(row.answerNl) && (
              <Text style={[styles.answerText, { color: theme.textPrimary }]}>{row.answerNl}</Text>
            )}
            {Boolean(row.backgroundNoteNl) && (
              <View style={[styles.noteBox, { borderTopColor: theme.border }]}>
                <Text style={[styles.noteLabel, { color: theme.primaryText }]}>
                  Achtergrondinformatie
                </Text>
                <Text style={[styles.noteText, { color: theme.textSecondary }]}>
                  {row.backgroundNoteNl}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          setRevealed((prev) => !prev);
        }}
        style={[
          styles.revealBtn,
          {
            backgroundColor: revealed ? theme.surfaceElevated : theme.primary,
            borderColor: revealed ? theme.border : theme.primary,
          },
        ]}
      >
        {revealed ? (
          <EyeOff size={15} color={theme.textPrimary} />
        ) : (
          <Eye size={15} color={theme.onPrimary} />
        )}
        <Text
          style={[styles.revealBtnText, { color: revealed ? theme.textPrimary : theme.onPrimary }]}
        >
          {revealed ? "Verberg antwoord" : "Toon antwoord"}
        </Text>
      </Pressable>

      <View style={styles.evalRow}>
        <Pressable
          onPress={() => handleMarkAndAdvance("practice")}
          style={[
            styles.evalBtn,
            {
              backgroundColor: status === "practice" ? theme.primarySoft : theme.surfaceElevated,
              borderColor: status === "practice" ? theme.primary : theme.border,
            },
          ]}
        >
          <RotateCcw
            size={15}
            color={status === "practice" ? theme.primaryText : theme.textSecondary}
          />
          <Text
            style={[
              styles.evalText,
              { color: status === "practice" ? theme.primaryText : theme.textPrimary },
            ]}
          >
            Nog oefenen
          </Text>
        </Pressable>

        <Pressable
          onPress={() => handleMarkAndAdvance("understood")}
          style={[
            styles.evalBtn,
            {
              backgroundColor: status === "understood" ? theme.oliveSoft : theme.surfaceElevated,
              borderColor: status === "understood" ? theme.olive : theme.border,
            },
          ]}
        >
          <CheckCircle2
            size={15}
            color={status === "understood" ? theme.oliveText : theme.textSecondary}
          />
          <Text
            style={[
              styles.evalText,
              { color: status === "understood" ? theme.oliveText : theme.textPrimary },
            ]}
          >
            Begrepen
          </Text>
        </Pressable>
      </View>

      <View style={styles.navRow}>
        <Pressable
          onPress={() => {
            if (safeIdx > 0) {
              triggerSelectionHaptic();
              onChangeIndex(safeIdx - 1);
            }
          }}
          disabled={safeIdx === 0}
          style={[
            styles.navBtn,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: safeIdx === 0 ? 0.45 : 1,
            },
          ]}
        >
          <ChevronLeft size={16} color={theme.textPrimary} />
          <Text style={[styles.navText, { color: theme.textPrimary }]}>Vorige</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            if (safeIdx < items.length - 1) {
              triggerSelectionHaptic();
              onChangeIndex(safeIdx + 1);
            }
          }}
          disabled={safeIdx >= items.length - 1}
          style={[
            styles.navBtn,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: safeIdx >= items.length - 1 ? 0.45 : 1,
            },
          ]}
        >
          <Text style={[styles.navText, { color: theme.textPrimary }]}>Volgende</Text>
          <ChevronRight size={16} color={theme.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  counterText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5 },
  taskLabel: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  focusCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  contextBanner: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  contextText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5, lineHeight: 18 },
  promptBlock: { gap: 6 },
  promptLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15.5, lineHeight: 22 },
  promptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 37,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  promptNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 21 },
  subPromptList: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  subPromptRow: { gap: 2 },
  subPromptLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5, lineHeight: 19 },
  subPromptSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 19,
    lineHeight: 32,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  noteBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    marginTop: 4,
    gap: 3,
  },
  noteLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  noteText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12.5, lineHeight: 19 },
  hintBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  hintBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  answerBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  answerLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  fieldRow: { gap: 2 },
  fieldLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  fieldLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, lineHeight: 20 },
  fieldSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  fieldNote: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  answerText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5, lineHeight: 20 },
  revealBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
  },
  revealBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
  evalRow: { flexDirection: "row", gap: 10 },
  evalBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
  },
  evalText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  navRow: { flexDirection: "row", gap: 10 },
  navBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 9,
  },
  navText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5 },
});
