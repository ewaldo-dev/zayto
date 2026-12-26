import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Eye, EyeOff, Languages } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type { ReadingGlossaryItem, ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type { AlignedSentencePair } from "../model/readingTextModel";

interface ReadingSentenceBlockProps {
  sentence: AlignedSentencePair;
  scriptMode: ReadingScriptMode;
  glossaryByNum: Map<number, ReadingGlossaryItem>;
  isFirstInParagraph: boolean;
  isNlRevealed: boolean;
  isLatinPeeked: boolean;
  onToggleNl: () => void;
  onToggleLatinPeek: () => void;
  onPressGlossaryWord: (item: ReadingGlossaryItem) => void;
}

/**
 * Renders a single sentence pair with inline gloss references in both Serto and Latin,
 * a direct per-sentence Dutch translation toggle, and a dedicated Latin peek action
 * in Serto-only mode so word lookups and script peeking never collide.
 */
export const ReadingSentenceBlock: React.FC<ReadingSentenceBlockProps> = ({
  sentence,
  scriptMode,
  glossaryByNum,
  isFirstInParagraph,
  isNlRevealed,
  isLatinPeeked,
  onToggleNl,
  onToggleLatinPeek,
  onPressGlossaryWord,
}) => {
  const theme = useSuryoyeTheme();
  const showSerto = (scriptMode === "both" || scriptMode === "serto") && Boolean(sentence.serto);
  const showLatin =
    (scriptMode === "both" ||
      scriptMode === "latin" ||
      (scriptMode === "serto" && isLatinPeeked)) &&
    Boolean(sentence.latin);

  const hasSertoTokens = sentence.sertoTokens.length > 0;
  const hasSentenceNl = Boolean(sentence.nl && sentence.nl.trim().length > 0);
  const showLatinPeekBtn = scriptMode === "serto" && Boolean(sentence.latin);

  return (
    <View
      style={[
        styles.sentenceBlock,
        !isFirstInParagraph && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.border,
          paddingTop: 12,
        },
      ]}
    >
      {showSerto && (
        <Text style={[styles.paraSerto, { color: theme.textPrimary }]}>
          {hasSertoTokens
            ? sentence.sertoTokens.map((tok, tIdx) => {
                const display =
                  tIdx === 0 || tIdx === sentence.sertoTokens.length - 1
                    ? padSertoText(tok.text)
                    : tok.text;
                if (tok.footnoteNum === null) {
                  return <React.Fragment key={tIdx}>{display}</React.Fragment>;
                }
                const gItem = glossaryByNum.get(tok.footnoteNum) ?? null;
                return (
                  <Text
                    key={tIdx}
                    onPress={() => {
                      if (!gItem) return;
                      triggerSelectionHaptic();
                      onPressGlossaryWord(gItem);
                    }}
                    style={[
                      styles.sertoGlossedWord,
                      { color: theme.primaryText, textDecorationColor: theme.primaryText },
                    ]}
                  >
                    {display}
                  </Text>
                );
              })
            : padSertoText(sentence.serto)}
        </Text>
      )}

      {showLatin && (
        <Text style={[styles.paraLatin, { color: theme.textSecondary }]}>
          {sentence.tokens.map((tok, tIdx) => {
            if (tok.footnoteNum === null) {
              return <React.Fragment key={tIdx}>{tok.text}</React.Fragment>;
            }
            const gItem = glossaryByNum.get(tok.footnoteNum) ?? null;
            return (
              <Text
                key={tIdx}
                onPress={() => {
                  if (!gItem) return;
                  triggerSelectionHaptic();
                  onPressGlossaryWord(gItem);
                }}
                style={[
                  styles.latinGlossedWord,
                  { color: theme.primaryText, textDecorationColor: theme.primaryText },
                ]}
              >
                {tok.text}
              </Text>
            );
          })}
        </Text>
      )}

      {(hasSentenceNl || showLatinPeekBtn) && (
        <View style={styles.actionRow}>
          {hasSentenceNl && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onToggleNl();
              }}
              hitSlop={6}
              style={[
                styles.actionPill,
                {
                  backgroundColor: isNlRevealed ? theme.primarySoft : theme.surface,
                  borderColor: isNlRevealed ? theme.primary : theme.border,
                },
              ]}
            >
              {isNlRevealed ? (
                <EyeOff size={12} color={theme.primaryText} />
              ) : (
                <Eye size={12} color={theme.textMuted} />
              )}
              <Text
                style={[
                  styles.actionText,
                  { color: isNlRevealed ? theme.primaryText : theme.textMuted },
                ]}
              >
                {isNlRevealed ? "Verberg NL" : "Vertaling"}
              </Text>
            </Pressable>
          )}

          {showLatinPeekBtn && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onToggleLatinPeek();
              }}
              hitSlop={6}
              style={[
                styles.actionPill,
                {
                  backgroundColor: isLatinPeeked ? theme.primarySoft : theme.surface,
                  borderColor: isLatinPeeked ? theme.primary : theme.border,
                },
              ]}
            >
              <Languages size={12} color={isLatinPeeked ? theme.primaryText : theme.textMuted} />
              <Text
                style={[
                  styles.actionText,
                  { color: isLatinPeeked ? theme.primaryText : theme.textMuted },
                ]}
              >
                {isLatinPeeked ? "Verberg Latijn" : "Latijn"}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {hasSentenceNl && isNlRevealed && (
        <View
          style={[styles.nlBox, { backgroundColor: theme.surface, borderLeftColor: theme.primary }]}
        >
          <Text style={[styles.paraNl, { color: theme.textSecondary }]}>{sentence.nl}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  sentenceBlock: { gap: 6 },
  paraSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 40,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  sertoGlossedWord: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    textDecorationLine: "underline",
    textDecorationStyle: "dotted",
  },
  paraLatin: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 15,
    lineHeight: 23,
  },
  latinGlossedWord: {
    fontFamily: SURAYT_FONTS.latinBold,
    textDecorationLine: "underline",
    textDecorationStyle: "dotted",
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  actionText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  nlBox: {
    borderRadius: 10,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 2,
  },
  paraNl: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
});
