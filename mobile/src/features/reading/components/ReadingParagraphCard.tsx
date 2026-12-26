import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen, Pause, Play } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP } from "../../../components/suryoye-ui/Pill";
import type {
  ReadingGlossaryItem,
  ReadingParagraphItem,
  ReadingScriptMode,
} from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import type { AlignedSentencePair } from "../model/readingTextModel";
import { ReadingSentenceBlock } from "./ReadingSentenceBlock";

interface ReadingParagraphCardProps {
  paragraphIndex: number;
  totalParagraphs: number;
  paragraph: ReadingParagraphItem;
  sentences: AlignedSentencePair[];
  scriptMode: ReadingScriptMode;
  glossaryByNum: Map<number, ReadingGlossaryItem>;
  isPlaying: boolean;
  isPaused?: boolean;
  showAllTranslations: boolean;
  revealedSentNl: Record<string, boolean>;
  peekedSentences: Record<string, boolean>;
  onPlayAudio: (paragraphIndex: number) => void;
  onOpenParagraphGlossary: (paraNums: number[]) => void;
  onPressGlossaryWord: (item: ReadingGlossaryItem, paraNums: number[]) => void;
  onToggleSentenceNl: (sentKey: string) => void;
  onToggleSentencePeek: (sentKey: string) => void;
}

/**
 * Renders one Qëryono story paragraph card with part index, audio playback chip,
 * paragraph glossary chip, and aligned sentence blocks.
 */
export const ReadingParagraphCard: React.FC<ReadingParagraphCardProps> = React.memo(
  function ReadingParagraphCard({
    paragraphIndex,
    totalParagraphs,
    paragraph,
    sentences,
    scriptMode,
    glossaryByNum,
    isPlaying,
    isPaused = false,
    showAllTranslations,
    revealedSentNl,
    peekedSentences,
    onPlayAudio,
    onOpenParagraphGlossary,
    onPressGlossaryWord,
    onToggleSentenceNl,
    onToggleSentencePeek,
  }) {
    const theme = useSuryoyeTheme();
    const paraNums = useMemo(
      () => Array.from(new Set(sentences.flatMap((s) => s.footnoteNums))),
      [sentences]
    );

    return (
      <View
        style={[
          styles.paraCard,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: isPlaying || isPaused ? theme.primary : theme.border,
          },
        ]}
      >
        <View style={[styles.paraHeader, { borderBottomColor: theme.border }]}>
          <Text style={[styles.paraIndexLabel, { color: theme.textMuted }]}>
            Deel {paragraphIndex + 1} van {totalParagraphs}
          </Text>
          <View style={styles.paraHeaderActions}>
            {Boolean(paragraph.audioUrl) && (
              <Pill
                label={isPlaying ? "Pauzeer" : isPaused ? "Hervat" : "Luister"}
                size="sm"
                tone={isPlaying ? "solidPrimary" : "primary"}
                bordered
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                onPress={() => onPlayAudio(paragraphIndex)}
                leadingIcon={
                  isPlaying ? (
                    <Pause size={12} color={theme.onPrimary} />
                  ) : (
                    <Play size={12} color={theme.primaryText} />
                  )
                }
              />
            )}

            {paraNums.length > 0 && (
              <Pill
                label={`Woorden (${paraNums.length})`}
                size="sm"
                tone="neutral"
                bordered
                haptic
                hitSlop={PILL_ROW_HIT_SLOP}
                onPress={() => onOpenParagraphGlossary(paraNums)}
                leadingIcon={<BookOpen size={12} color={theme.primaryText} />}
              />
            )}
          </View>
        </View>

        {sentences.map((sent, sIdx) => {
          const sentKey = `${paragraphIndex}_${sIdx}`;
          return (
            <ReadingSentenceBlock
              key={sentKey}
              sentence={sent}
              scriptMode={scriptMode}
              glossaryByNum={glossaryByNum}
              isFirstInParagraph={sIdx === 0}
              isNlRevealed={showAllTranslations || Boolean(revealedSentNl[sentKey])}
              isLatinPeeked={Boolean(peekedSentences[sentKey])}
              onToggleNl={() => onToggleSentenceNl(sentKey)}
              onToggleLatinPeek={() => onToggleSentencePeek(sentKey)}
              onPressGlossaryWord={(gItem) => onPressGlossaryWord(gItem, paraNums)}
            />
          );
        })}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  paraCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  paraHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  paraIndexLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5, flexShrink: 1 },
  paraHeaderActions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
});
