import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { BookOpen, Eye, EyeOff, Pause, Volume2 } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import type { ReadingScriptMode, StoryWordGloss } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type { StorySentenceViewModel } from "../model/chapterStoryModel";

interface StorySentenceCardProps {
  index: number;
  model: StorySentenceViewModel;
  scriptMode: ReadingScriptMode;
  isActiveAudio: boolean;
  isLoadingAudio: boolean;
  isNlRevealed: boolean;
  onLayoutY: (index: number, y: number) => void;
  onPressPlay: () => void;
  onToggleNl: () => void;
  onPressWordGloss: (gloss: StoryWordGloss) => void;
  onOpenSentenceWords: () => void;
}

/**
 * Renders a single narrative story sentence with per-word tappable Serto and Latin tokens.
 * Uses individual Pressable chips in a `row-reverse` flex-wrap container for Serto words
 * and a View dotted bottom border for unknown core words (1C-2) to avoid Android RTL
 * nested-Text hit-testing and textDecorationStyle bugs while preserving cursive joining.
 */
export const StorySentenceCard: React.FC<StorySentenceCardProps> = ({
  index,
  model,
  scriptMode,
  isActiveAudio,
  isLoadingAudio,
  isNlRevealed,
  onLayoutY,
  onPressPlay,
  onToggleNl,
  onPressWordGloss,
  onOpenSentenceWords,
}) => {
  const theme = useSuryoyeTheme();
  const { sentence, sertoTokens, latinTokens, sentenceGlosses } = model;

  const showSerto = (scriptMode === "both" || scriptMode === "serto") && sertoTokens.length > 0;
  const showLatin = (scriptMode === "both" || scriptMode === "latin") && latinTokens.length > 0;
  const hasAudio = Boolean(sentence.audioUrl);

  return (
    <View
      onLayout={(e) => onLayoutY(index, e.nativeEvent.layout.y)}
      style={[
        styles.card,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: isActiveAudio ? theme.primary : theme.border,
          borderWidth: isActiveAudio ? 1.5 : 1,
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.sentenceNum, { color: theme.textMuted }]}>Zin {index + 1}</Text>
        {hasAudio && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onPressPlay();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={
              isActiveAudio ? `Pauzeer zin ${index + 1}` : `Speel zin ${index + 1}`
            }
            style={[
              styles.audioBtn,
              {
                backgroundColor: isActiveAudio ? theme.primary : theme.primarySoft,
              },
            ]}
          >
            {isLoadingAudio ? (
              <ActivityIndicator size="small" color={theme.onPrimary} />
            ) : isActiveAudio ? (
              <Pause size={14} color={theme.onPrimary} />
            ) : (
              <Volume2 size={14} color={theme.primaryText} />
            )}
          </Pressable>
        )}
      </View>

      {showSerto && (
        <View style={styles.sertoFlow}>
          {sertoTokens.map((tok, tIdx) => {
            const inner = (
              <View
                style={
                  tok.isUnknownCore
                    ? [styles.unknownUnderline, { borderBottomColor: theme.primaryText }]
                    : undefined
                }
              >
                <Text
                  style={[
                    styles.sertoWord,
                    { color: tok.isUnknownCore ? theme.primaryText : theme.textPrimary },
                  ]}
                >
                  {padSertoText(tok.text)}
                </Text>
              </View>
            );

            if (!tok.gloss) {
              return <View key={`s_${tIdx}`}>{inner}</View>;
            }

            const gloss = tok.gloss;
            return (
              <Pressable
                key={`s_${tIdx}`}
                onPress={() => {
                  Haptics.selectionAsync();
                  onPressWordGloss(gloss);
                }}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={`Woorduitleg voor ${gloss.suraytLat}`}
                style={({ pressed }) => [styles.wordPressable, { opacity: pressed ? 0.65 : 1 }]}
              >
                {inner}
              </Pressable>
            );
          })}
        </View>
      )}

      {showLatin && (
        <View style={styles.latinFlow}>
          {latinTokens.map((tok, tIdx) => {
            if (!tok.isWord) {
              return null;
            }
            const inner = (
              <View
                style={
                  tok.isUnknownCore
                    ? [styles.unknownUnderline, { borderBottomColor: theme.primaryText }]
                    : undefined
                }
              >
                <Text
                  style={[
                    styles.latinWord,
                    {
                      color: tok.isUnknownCore ? theme.primaryText : theme.textSecondary,
                      fontFamily: tok.isUnknownCore
                        ? SURAYT_FONTS.latinBold
                        : SURAYT_FONTS.latinRegular,
                    },
                  ]}
                >
                  {tok.text}
                </Text>
              </View>
            );

            if (!tok.gloss) {
              return <View key={`l_${tIdx}`}>{inner}</View>;
            }

            const gloss = tok.gloss;
            return (
              <Pressable
                key={`l_${tIdx}`}
                onPress={() => {
                  Haptics.selectionAsync();
                  onPressWordGloss(gloss);
                }}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={`Woorduitleg voor ${gloss.suraytLat}`}
                style={({ pressed }) => [styles.wordPressable, { opacity: pressed ? 0.65 : 1 }]}
              >
                {inner}
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={styles.actionRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onToggleNl();
          }}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={isNlRevealed ? "Verberg Nederlandse vertaling" : "Toon vertaling"}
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

        {sentenceGlosses.length > 0 && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onOpenSentenceWords();
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Bekijk ${sentenceGlosses.length} woorden uit zin ${index + 1}`}
            style={[
              styles.actionPill,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <BookOpen size={12} color={theme.primaryText} />
            <Text style={[styles.actionText, { color: theme.primaryText }]}>
              Woorden ({sentenceGlosses.length})
            </Text>
          </Pressable>
        )}
      </View>

      {isNlRevealed && (
        <View
          style={[styles.nlBox, { backgroundColor: theme.surface, borderLeftColor: theme.primary }]}
        >
          <Text style={[styles.nlText, { color: theme.textSecondary }]}>
            {sentence.translationNl}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sentenceNum: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.4,
  },
  audioBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  sertoFlow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
    rowGap: 4,
  },
  sertoWord: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 36,
    paddingHorizontal: 3,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  latinFlow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 5,
    rowGap: 4,
  },
  latinWord: {
    fontSize: 15,
    lineHeight: 22,
  },
  wordPressable: {
    borderRadius: 4,
  },
  unknownUnderline: {
    borderBottomWidth: 1.5,
    borderStyle: "dotted",
    paddingBottom: 1,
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
    paddingVertical: 6,
  },
  actionText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11.5,
  },
  nlBox: {
    borderRadius: 10,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  nlText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
});
