import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Eye, EyeOff, Languages } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP } from "@suryoye-ui";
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
            <Pill
              label={isNlRevealed ? "Verberg NL" : "Vertaling"}
              size="sm"
              tone={isNlRevealed ? "primary" : "neutral"}
              bordered
              selected={isNlRevealed}
              haptic
              hitSlop={PILL_ROW_HIT_SLOP}
              onPress={onToggleNl}
              leadingIcon={
                isNlRevealed ? (
                  <EyeOff size={12} color={theme.primaryText} />
                ) : (
                  <Eye size={12} color={theme.textSecondary} />
                )
              }
            />
          )}

          {showLatinPeekBtn && (
            <Pill
              label={isLatinPeeked ? "Verberg Latijn" : "Latijn"}
              size="sm"
              tone={isLatinPeeked ? "primary" : "neutral"}
              bordered
              selected={isLatinPeeked}
              haptic
              hitSlop={PILL_ROW_HIT_SLOP}
              onPress={onToggleLatinPeek}
              leadingIcon={
                <Languages
                  size={12}
                  color={isLatinPeeked ? theme.primaryText : theme.textSecondary}
                />
              }
            />
          )}
        </View>
      )}

      {hasSentenceNl && isNlRevealed && (
        <View
          style={[
            styles.nlBox,
            { backgroundColor: theme.surface, borderLeftColor: theme.primaryIndicator },
          ]}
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
