import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Square,
  Volume2,
} from "lucide-react-native";
import type { DictionaryWordEntry } from "../../../core/db/repositories/WordRepository";
import type { SentenceRow, WordRow } from "../../../db/schema";
import { AudioPlaybackSnapshot, suraytAudio } from "../../../engine/audio";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import type { SuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { splitTextWithHighlight } from "../exampleSentenceMatcher";

const DEFAULT_VISIBLE_EXAMPLES = 3;
const DETAIL_SERTO_STYLE = getSertoTextStyle("sm", false);

type UnifiedExampleItem =
  | { kind: "expression"; key: string; entry: DictionaryWordEntry }
  | { kind: "sentence"; key: string; sentence: SentenceRow };

interface WordDetailExamplesCardProps {
  targetWord: WordRow;
  expressions: DictionaryWordEntry[];
  sentences: SentenceRow[];
  theme: SuryoyeTheme;
  audioState: AudioPlaybackSnapshot;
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
  audioState,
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
      <View style={styles.sectionTitleRow}>
        <BookOpen size={14} color={theme.primaryText} />
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          {items.length > 1 ? `Voorbeelden (${items.length})` : "Voorbeeld"}
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {visibleItems.map((item, idx) => (
          <React.Fragment key={item.key}>
            {idx > 0 && <View style={[styles.divider, { backgroundColor: theme.border }]} />}
            <ExampleRow
              item={item}
              targetWord={targetWord}
              theme={theme}
              audioState={audioState}
              onSelectExpression={onSelectExpression}
            />
          </React.Fragment>
        ))}

        {hasMore && (
          <>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setShowAll((prev) => !prev);
              }}
              accessibilityRole="button"
              accessibilityLabel={
                showAll ? "Toon minder voorbeelden" : `Toon alle ${items.length} voorbeelden`
              }
              style={({ pressed }) => [styles.toggleFooter, { opacity: pressed ? 0.75 : 1 }]}
            >
              <Text style={[styles.toggleFooterText, { color: theme.primaryText }]}>
                {showAll ? "Toon minder" : `Toon alle ${items.length} voorbeelden`}
              </Text>
              {showAll ? (
                <ChevronUp size={15} color={theme.primaryText} />
              ) : (
                <ChevronDown size={15} color={theme.primaryText} />
              )}
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
};

interface ExampleRowProps {
  item: UnifiedExampleItem;
  targetWord: WordRow;
  theme: SuryoyeTheme;
  audioState: AudioPlaybackSnapshot;
  onSelectExpression: (wordId: string) => void;
}

const ExampleRow: React.FC<ExampleRowProps> = ({
  item,
  targetWord,
  theme,
  audioState,
  onSelectExpression,
}) => {
  const isExpression = item.kind === "expression";
  const rawSerto = isExpression ? item.entry.word.suraytSerto : item.sentence.suraytSerto;
  const rawLat = isExpression
    ? cleanLatinDisplay(item.entry.word.suraytLat)
    : item.sentence.suraytLat;
  const translationNl = isExpression ? item.entry.word.translationNl : item.sentence.translationNl;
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

  const hasAudio = Boolean(audioUrl || audioAltUrl);
  const isLoading = audioState.activeItemId === audioId && audioState.status === "loading";
  const isPlaying = audioState.activeItemId === audioId && audioState.status === "playing";
  const hasError = audioState.errorItemId === audioId && audioState.status === "error";

  const statusDotColor =
    isExpression && item.entry.learningState === "mastered"
      ? theme.successText
      : isExpression && item.entry.learningState === "learning"
        ? theme.saffronIndicator
        : null;

  const content = (
    <>
      <View style={styles.textWrap}>
        {isExpression && (
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.expressionBadge,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.expressionBadgeText, { color: theme.textMuted }]}>
                Uitdrukking
              </Text>
            </View>
          </View>
        )}

        {sertoSegments.length > 0 && (
          <Text style={[DETAIL_SERTO_STYLE, styles.sertoText, { color: theme.textPrimary }]}>
            {sertoSegments.map((seg, idx) =>
              seg.highlighted ? (
                <Text
                  key={idx}
                  style={{
                    fontFamily: SURAYT_FONTS.sertoRegular,
                    color: theme.primaryText,
                    backgroundColor: theme.primarySoft,
                  }}
                >
                  {seg.text}
                </Text>
              ) : (
                <Text key={idx} style={{ fontFamily: SURAYT_FONTS.sertoRegular }}>
                  {seg.text}
                </Text>
              )
            )}
          </Text>
        )}

        <Text style={[styles.latinText, { color: theme.textSecondary }]}>
          {latinSegments.map((seg, idx) =>
            seg.highlighted ? (
              <Text
                key={idx}
                style={[
                  styles.latinHighlight,
                  { color: theme.primaryText, backgroundColor: theme.primarySoft },
                ]}
              >
                {seg.text}
              </Text>
            ) : (
              <Text key={idx}>{seg.text}</Text>
            )
          )}
        </Text>

        <View style={styles.nlRow}>
          {statusDotColor && (
            <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
          )}
          <Text style={[styles.nlText, { color: theme.textPrimary }]}>{translationNl}</Text>
        </View>

        {hasError && (
          <Text style={[styles.audioErrorText, { color: theme.terracottaText }]}>
            Audio niet beschikbaar
          </Text>
        )}
      </View>

      <View style={styles.actionsCol}>
        {hasAudio && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              suraytAudio.togglePronunciation(audioId, audioUrl, 1.0, audioAltUrl);
            }}
            hitSlop={6}
            style={[
              styles.audioBtn,
              { backgroundColor: isPlaying ? theme.primarySoft : theme.surfaceElevated },
            ]}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? "Stop audio" : `Beluister ${rawLat}`}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={theme.primaryText} />
            ) : isPlaying ? (
              <Square size={13} color={theme.primaryText} fill={theme.primaryText} />
            ) : (
              <Volume2 size={15} color={theme.primaryText} />
            )}
          </Pressable>
        )}
        {isExpression && <ChevronRight size={15} color={theme.textMuted} />}
      </View>
    </>
  );

  if (isExpression) {
    return (
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          suraytAudio.stop();
          onSelectExpression(item.entry.word.id);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Open uitdrukking ${translationNl}, ${rawLat}`}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.8 : 1 }]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.row}>{content}</View>;
};

const styles = StyleSheet.create({
  sectionBlock: {
    gap: 8,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  textWrap: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  expressionBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  expressionBadgeText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
  },
  sertoText: {
    alignSelf: "stretch",
    textAlign: "right",
  },
  latinText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  latinHighlight: {
    fontFamily: SURAYT_FONTS.latinBold,
  },
  nlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  nlText: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 19,
  },
  audioErrorText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 2,
  },
  actionsCol: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  audioBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  toggleFooterText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
});
