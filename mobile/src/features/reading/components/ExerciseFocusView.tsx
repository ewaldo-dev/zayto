import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen, ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react-native";
import { EmptyStateView, NoticeBox, Pill, SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import type { ExerciseQuestionStatus, ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import {
  computeNextFocusIndex,
  extractRowScripts,
  hasExerciseAnswer,
  type ExerciseFilterMode,
  type TrackableExerciseItem,
} from "../model/readingExerciseModel";
import { ExerciseAnswerBlock } from "./ExerciseAnswerBlock";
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
  const isGrammar = exercise.layout === "grouped" || exercise.layout === "table";
  const canReveal = hasExerciseAnswer(row, scriptMode, showAllNl) || Boolean(row.backgroundNoteNl);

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

      <SurfaceCard
        tone="elevated"
        padding="md"
        style={[
          styles.focusCard,
          status === "understood"
            ? { borderColor: theme.oliveIndicator }
            : status === "practice"
              ? { borderColor: theme.primaryIndicator }
              : undefined,
        ]}
      >
        {exercise.layout === "grouped" && showAllNl && Boolean(exercise.instructionNl) && (
          <NoticeBox tone="neutral">{exercise.instructionNl}</NoticeBox>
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
          <SurfaceCard tone="surface" padding="sm" style={styles.subPromptList}>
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
          </SurfaceCard>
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
          <ExerciseAnswerBlock
            row={row}
            scriptMode={scriptMode}
            showAllNl={showAllNl}
            title={isGrammar ? "Antwoord" : "Modelantwoord"}
          />
        )}

        {revealed && Boolean(row.backgroundNoteNl) && (
          <NoticeBox tone="info" title="Achtergrondinformatie">
            {row.backgroundNoteNl}
          </NoticeBox>
        )}
      </SurfaceCard>

      {canReveal && (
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
        />
      )}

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
    gap: 12,
  },
  hintRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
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
  navRow: { flexDirection: "row", gap: 10 },
  navBtn: {
    flex: 1,
    paddingHorizontal: 10,
  },
});
