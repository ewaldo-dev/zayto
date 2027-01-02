import React, { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react-native";
import { SectionHeader, SurfaceCard, SuryoyeButton } from "@suryoye-ui";
import { HighlightedSentenceRow } from "../../../components/audio/HighlightedSentenceRow";
import type { DictionaryWordEntry } from "../../../core/db/repositories/WordRepository";
import type { SentenceRow, WordRow } from "../../../db/schema";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { padSertoText } from "../../../theme/typography";
import { splitTextWithHighlight } from "../exampleSentenceMatcher";

const DEFAULT_VISIBLE_EXAMPLES = 3;

type UnifiedExampleItem =
  | { kind: "expression"; key: string; entry: DictionaryWordEntry }
  | { kind: "sentence"; key: string; sentence: SentenceRow };

interface WordDetailExamplesCardProps {
  targetWord: WordRow;
  expressions: DictionaryWordEntry[];
  sentences: SentenceRow[];
  theme: SuryoyeTheme;
  onSelectExpression: (wordId: string) => void;
}

/**
 * Unified "Voorbeelden" card merging multi-word expressions and verified example
 * sentences into a single framed container with hairline dividers, subtle
 * "Uitdrukking" tags for clickable expressions, and a top-3 default with an
 * inline expand toggle.
 */
export const WordDetailExamplesCard: React.FC<WordDetailExamplesCardProps> = ({
  targetWord,
  expressions,
  sentences,
  theme,
  onSelectExpression,
}) => {
  const [showAll, setShowAll] = useState(false);

  const items = useMemo<UnifiedExampleItem[]>(() => {
    const merged: UnifiedExampleItem[] = [];
    for (const entry of expressions) {
      merged.push({ kind: "expression", key: `expr_${entry.word.id}`, entry });
    }
    for (const sentence of sentences) {
      merged.push({ kind: "sentence", key: `sent_${sentence.id}`, sentence });
    }
    return merged;
  }, [expressions, sentences]);

  if (items.length === 0) return null;

  const visibleItems = showAll ? items : items.slice(0, DEFAULT_VISIBLE_EXAMPLES);
  const hasMore = items.length > DEFAULT_VISIBLE_EXAMPLES;

  return (
    <View style={styles.sectionBlock}>
      <SectionHeader
        variant="title"
        icon={<BookOpen size={14} color={theme.primaryText} />}
        title={items.length > 1 ? `Voorbeelden (${items.length})` : "Voorbeeld"}
      />

      <SurfaceCard tone="surface" padding="none">
        {visibleItems.map((item, idx) => (
          <React.Fragment key={item.key}>
            {idx > 0 && <View style={[styles.divider, { backgroundColor: theme.border }]} />}
            <ExampleRow
              item={item}
              targetWord={targetWord}
              theme={theme}
              onSelectExpression={onSelectExpression}
            />
          </React.Fragment>
        ))}

        {hasMore && (
          <>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <SuryoyeButton
              label={showAll ? "Toon minder" : `Toon alle ${items.length} voorbeelden`}
              accessibilityLabel={
                showAll ? "Toon minder voorbeelden" : `Toon alle ${items.length} voorbeelden`
              }
              variant="ghost"
              size="sm"
              haptic="selection"
              trailingIcon={showAll ? ChevronUp : ChevronDown}
              onPress={() => setShowAll((prev) => !prev)}
            />
          </>
        )}
      </SurfaceCard>
    </View>
  );
};

interface ExampleRowProps {
  item: UnifiedExampleItem;
  targetWord: WordRow;
  theme: SuryoyeTheme;
  onSelectExpression: (wordId: string) => void;
}

const ExampleRow: React.FC<ExampleRowProps> = React.memo(
  ({ item, targetWord, theme, onSelectExpression }) => {
    const isExpression = item.kind === "expression";
    const rawSerto = isExpression ? item.entry.word.suraytSerto : item.sentence.suraytSerto;
    const rawLat = isExpression
      ? cleanLatinDisplay(item.entry.word.suraytLat)
      : item.sentence.suraytLat;
    const translationNl = isExpression
      ? item.entry.word.translationNl
      : item.sentence.translationNl;
    const audioId = isExpression ? item.entry.word.id : item.sentence.id;
    const audioUrl = isExpression ? item.entry.word.audioUrl : item.sentence.audioUrl;
    const audioAltUrl = isExpression ? item.entry.word.audioAltUrl : item.sentence.audioAltUrl;

    const cleanedSerto = useMemo(() => (rawSerto ? cleanSertoDisplay(rawSerto) : ""), [rawSerto]);

    const sertoSegments = useMemo(() => {
      if (!cleanedSerto) return [];
      const padded = padSertoText(cleanedSerto);
      return splitTextWithHighlight(
        padded,
        targetWord.suraytSerto || targetWord.suraytSertoUnvocalized,
        "serto",
        targetWord.pluralSerto
      );
    }, [
      cleanedSerto,
      targetWord.suraytSerto,
      targetWord.suraytSertoUnvocalized,
      targetWord.pluralSerto,
    ]);

    const latinSegments = useMemo(
      () =>
        splitTextWithHighlight(
          rawLat,
          targetWord.suraytLat || targetWord.suraytLatSearch,
          "latin",
          targetWord.pluralLat
        ),
      [rawLat, targetWord.suraytLat, targetWord.suraytLatSearch, targetWord.pluralLat]
    );

    const statusDotColor =
      isExpression && item.entry.learningState === "mastered"
        ? theme.successText
        : isExpression && item.entry.learningState !== "new"
          ? theme.saffronIndicator
          : null;

    return (
      <HighlightedSentenceRow
        sertoSegments={sertoSegments}
        latinSegments={latinSegments}
        translationNl={translationNl}
        audioItemId={audioId}
        audioUrl={audioUrl}
        audioAltUrl={audioAltUrl}
        audioAccessibilityLabel={`Beluister ${rawLat}`}
        theme={theme}
        badgeLabel={isExpression ? "Uitdrukking" : undefined}
        statusDotColor={statusDotColor}
        onPressRow={isExpression ? () => onSelectExpression(item.entry.word.id) : undefined}
        rowAccessibilityLabel={
          isExpression ? `Open uitdrukking ${translationNl}, ${rawLat}` : undefined
        }
      />
    );
  }
);

ExampleRow.displayName = "ExampleRow";

const styles = StyleSheet.create({
  sectionBlock: {
    gap: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
  },
});
