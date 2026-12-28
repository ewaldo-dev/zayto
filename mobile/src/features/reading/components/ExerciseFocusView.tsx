import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen, ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react-native";
import { EmptyStateView, Pill, SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import type { ExerciseQuestionStatus, ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  computeNextFocusIndex,
  extractRowScripts,
  type ExerciseFilterMode,
  type TrackableExerciseItem,
} from "../model/readingExerciseModel";
import { ExerciseEvalRow } from "./ExerciseEvalRow";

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
  const lastAdvancedQKeyRef = useRef<string | null>(null);

  useEffect(() => {
    lastAdvancedQKeyRef.current = null;
  }, [currentQKey]);

  if (prevQKey !== currentQKey) {
    setPrevQKey(currentQKey);
    setRevealed(false);
  }

  if (!current) {
    return (
      <SurfaceCard padding="lg">
        <EmptyStateView variant="inline" message="Geen oefeningen gevonden in deze weergave." />
      </SurfaceCard>
    );
  }

  const { exercise, row, qKey } = current;
  const status = progressMap[qKey];
  const scripts = extractRowScripts(row.cells);
  const showLatin = scriptMode === "both" || scriptMode === "latin";
  const showSerto = scriptMode === "both" || scriptMode === "serto";
  const hasHint = typeof row.hintParagraphIndex === "number";

  const handleMarkAndAdvance = (nextStatus: ExerciseQuestionStatus) => {
    // Ignore extra taps that land before the re-render after advancing to the next item.
    if (lastAdvancedQKeyRef.current === qKey) return;
    onSetStatus(qKey, nextStatus);
    const nextIdx = computeNextFocusIndex(safeIdx, items.length, filterMode);
    if (filterMode === "practice" || nextIdx !== safeIdx) {
      lastAdvancedQKeyRef.current = qKey;
    }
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
          <View style={styles.hintRow}>
            <Pill
              label={`Bekijk in verhaal (deel ${(row.hintParagraphIndex ?? 0) + 1})`}
              size="sm"
              tone="primary"
              bordered
              haptic
              onPress={() => onOpenStoryParagraph(row.hintParagraphIndex as number)}
              leadingIcon={<BookOpen size={13} color={theme.primaryText} />}
            />
          </View>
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

      <SuryoyeButton
        label={revealed ? "Verberg antwoord" : "Toon antwoord"}
        variant={revealed ? "secondary" : "primary"}
        haptic="selection"
        icon={
          revealed ? (
            <EyeOff size={15} color={theme.textPrimary} />
          ) : (
            <Eye size={15} color={theme.onPrimary} />
          )
        }
        onPress={() => setRevealed((prev) => !prev)}
        labelStyle={styles.revealBtnText}
      />

      <ExerciseEvalRow status={status} onSelect={handleMarkAndAdvance} />

      <View style={styles.navRow}>
        <SuryoyeButton
          label="Vorige"
          variant="secondary"
          size="sm"
          haptic="selection"
          disabled={safeIdx === 0}
          onPress={() => {
            if (safeIdx > 0) onChangeIndex(safeIdx - 1);
          }}
          icon={
            <ChevronLeft size={16} color={safeIdx === 0 ? theme.disabledText : theme.textPrimary} />
          }
          style={styles.navBtn}
        />

        <SuryoyeButton
          label="Volgende"
          variant="secondary"
          size="sm"
          haptic="selection"
          disabled={safeIdx >= items.length - 1}
          onPress={() => {
            if (safeIdx < items.length - 1) onChangeIndex(safeIdx + 1);
          }}
          trailingIcon={
            <ChevronRight
              size={16}
              color={safeIdx >= items.length - 1 ? theme.disabledText : theme.textPrimary}
            />
          }
          style={styles.navBtn}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  counterText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12.5 },
  taskLabel: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, flexShrink: 1 },
  focusCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  hintRow: {
    flexDirection: "row",
    flexWrap: "wrap",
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
  revealBtnText: { fontSize: 13.5 },
  navRow: { flexDirection: "row", gap: 10 },
  navBtn: {
    flex: 1,
    paddingHorizontal: 10,
  },
  navText: { fontSize: 12.5 },
});
