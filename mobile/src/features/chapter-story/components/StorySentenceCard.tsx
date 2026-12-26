import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { BookOpen, Eye, EyeOff, HelpCircle, Pause, Play, Volume2 } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP } from "../../../components/suryoye-ui/Pill";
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
              <Pill
                label={`Woorden (${sentenceGlosses.length})`}
                size="sm"
                tone="primary"
                bordered
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                accessibilityLabel={`Bekijk ${sentenceGlosses.length} woorden uit zin ${index + 1}`}
                onPress={() =>
                  onPressWordGloss(sentence.id, null, sentenceGlosses, sentence.translationNl)
                }
                leadingIcon={<BookOpen size={12} color={theme.primaryText} />}
              />
            )}

            {showHelpPill && (
              <Pill
                label="Hulp"
                size="sm"
                tone="neutral"
                bordered
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                accessibilityLabel={`Zinshulp voor zin ${index + 1}`}
                onPress={() =>
                  onPressWordGloss(sentence.id, null, sentenceGlosses, sentence.translationNl)
                }
                leadingIcon={<HelpCircle size={12} color={theme.textSecondary} />}
              />
            )}

            {canToggleNl && (
              <Pill
                label={isSentenceNlVisible ? "Verberg NL" : "Toon NL"}
                size="sm"
                tone="neutral"
                bordered
                selected={isSentenceNlVisible}
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                accessibilityLabel={
                  isSentenceNlVisible
                    ? "Verberg Nederlandse vertaling"
                    : "Toon Nederlandse vertaling"
                }
                onPress={() => onToggleNl(sentence.id)}
                leadingIcon={
                  isSentenceNlVisible ? (
                    <EyeOff size={12} color={theme.textSecondary} />
                  ) : (
                    <Eye size={12} color={theme.textSecondary} />
                  )
                }
              />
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
