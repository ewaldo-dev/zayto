import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { BookOpen, Eye, EyeOff, HelpCircle, Pause, Play, Volume2 } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type { ReadingScriptMode, StoryWordGloss } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type { StorySentenceViewModel } from "../model/chapterStoryModel";

interface StorySentenceCardProps {
  index: number;
  model: StorySentenceViewModel;
  scriptMode: ReadingScriptMode;
  isPlayingAudio: boolean;
  isPausedAudio: boolean;
  isLoadingAudio: boolean;
  isSentenceNlVisible: boolean;
  canToggleNl: boolean;
  canOpenSentenceHelp: boolean;
  onLayoutY: (index: number, y: number) => void;
  onPressPlay: (index: number) => void;
  onToggleNl: (sentenceId: string) => void;
  onPressWordGloss: (
    sentenceId: string,
    gloss: StoryWordGloss | null,
    sentenceGlosses: StoryWordGloss[],
    sentenceTranslationNl: string
  ) => void;
}

/**
 * Renders a single narrative story sentence with per-word tappable Serto and Latin tokens.
 * Uses individual Pressable chips in a `row-reverse` flex-wrap container for Serto words
 * and a View dotted bottom border for unknown core words (1C-2) to avoid Android RTL
 * nested-Text hit-testing and textDecorationStyle bugs while preserving cursive joining.
 */
export const StorySentenceCard: React.FC<StorySentenceCardProps> = React.memo(
  function StorySentenceCard({
    index,
    model,
    scriptMode,
    isPlayingAudio,
    isPausedAudio,
    isLoadingAudio,
    isSentenceNlVisible,
    canToggleNl,
    canOpenSentenceHelp,
    onLayoutY,
    onPressPlay,
    onToggleNl,
    onPressWordGloss,
  }) {
    const theme = useSuryoyeTheme();
    const { sentence, sertoTokens, latinTokens, sentenceGlosses } = model;

    const showSerto = (scriptMode === "both" || scriptMode === "serto") && sertoTokens.length > 0;
    const showLatin = (scriptMode === "both" || scriptMode === "latin") && latinTokens.length > 0;
    const hasAudio = Boolean(sentence.audioUrl);
    const isHighlightedAudio = isPlayingAudio || isLoadingAudio || isPausedAudio;
    const showHelpPill = sentenceGlosses.length === 0 && canOpenSentenceHelp;
    const showActionRow = sentenceGlosses.length > 0 || showHelpPill || canToggleNl;

    return (
      <View
        onLayout={(e) => onLayoutY(index, e.nativeEvent.layout.y)}
        style={[
          styles.card,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: isHighlightedAudio ? theme.primary : theme.border,
            borderWidth: isHighlightedAudio ? 1.5 : 1,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <Text style={[styles.sentenceNum, { color: theme.textMuted }]}>Zin {index + 1}</Text>
          {hasAudio && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                onPressPlay(index);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                isPlayingAudio || isLoadingAudio
                  ? `Pauzeer zin ${index + 1}`
                  : isPausedAudio
                    ? `Hervat zin ${index + 1}`
                    : `Speel zin ${index + 1}`
              }
              style={[
                styles.audioBtn,
                {
                  backgroundColor:
                    isPlayingAudio || isLoadingAudio ? theme.primary : theme.primarySoft,
                  borderWidth: isPausedAudio ? 1 : 0,
                  borderColor: isPausedAudio ? theme.primary : "transparent",
                },
              ]}
            >
              {isLoadingAudio ? (
                <ActivityIndicator size="small" color={theme.onPrimary} />
              ) : isPlayingAudio ? (
                <Pause size={14} color={theme.onPrimary} />
              ) : isPausedAudio ? (
                <Play size={14} color={theme.primaryText} />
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
                    triggerSelectionHaptic();
                    onPressWordGloss(sentence.id, gloss, sentenceGlosses, sentence.translationNl);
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
                    triggerSelectionHaptic();
                    onPressWordGloss(sentence.id, gloss, sentenceGlosses, sentence.translationNl);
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

        {showActionRow && (
          <View style={styles.actionRow}>
            {sentenceGlosses.length > 0 && (
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  onPressWordGloss(sentence.id, null, sentenceGlosses, sentence.translationNl);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Bekijk ${sentenceGlosses.length} woorden uit zin ${index + 1}`}
                style={[
                  styles.wordsPill,
                  { backgroundColor: theme.primarySoft, borderColor: theme.border },
                ]}
              >
                <BookOpen size={12} color={theme.primaryText} />
                <Text style={[styles.wordsPillText, { color: theme.primaryText }]}>
                  Woorden ({sentenceGlosses.length})
                </Text>
              </Pressable>
            )}

            {showHelpPill && (
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  onPressWordGloss(sentence.id, null, sentenceGlosses, sentence.translationNl);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Zinshulp voor zin ${index + 1}`}
                style={[
                  styles.wordsPill,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <HelpCircle size={12} color={theme.textSecondary} />
                <Text style={[styles.wordsPillText, { color: theme.textSecondary }]}>Hulp</Text>
              </Pressable>
            )}

            {canToggleNl && (
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  onToggleNl(sentence.id);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={
                  isSentenceNlVisible
                    ? "Verberg Nederlandse vertaling"
                    : "Toon Nederlandse vertaling"
                }
                style={[
                  styles.nlGhostBtn,
                  {
                    backgroundColor: isSentenceNlVisible ? theme.surface : "transparent",
                    borderColor: isSentenceNlVisible ? theme.border : "transparent",
                  },
                ]}
              >
                {isSentenceNlVisible ? (
                  <EyeOff size={12} color={theme.textSecondary} />
                ) : (
                  <Eye size={12} color={theme.textMuted} />
                )}
                <Text
                  style={[
                    styles.nlGhostText,
                    { color: isSentenceNlVisible ? theme.textSecondary : theme.textMuted },
                  ]}
                >
                  {isSentenceNlVisible ? "Verberg NL" : "Toon NL"}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {isSentenceNlVisible && (
          <View
            style={[
              styles.nlBox,
              { backgroundColor: theme.surface, borderLeftColor: theme.primary },
            ]}
          >
            <Text style={[styles.nlText, { color: theme.textSecondary }]}>
              {sentence.translationNl}
            </Text>
          </View>
        )}
      </View>
    );
  }
);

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
    paddingBottom: 1,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  wordsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  wordsPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11.5,
  },
  nlGhostBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  nlGhostText: {
    fontFamily: SURAYT_FONTS.latinRegular,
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
