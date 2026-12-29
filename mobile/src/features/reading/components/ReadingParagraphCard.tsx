import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookOpen, Pause, Play } from "lucide-react-native";
import { Pill, PILL_ROW_HIT_SLOP, SurfaceCard } from "@suryoye-ui";
import type {
  ReadingGlossaryItem,
  ReadingParagraphItem,
  ReadingScriptMode,
} from "../../../core/db/repositories";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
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
  /** Toggled sentences of this part only; undefined while nothing was toggled. */
  revealedSentNl?: Record<number, boolean>;
  peekedSentences?: Record<number, boolean>;
  onPlayAudio: (paragraphIndex: number) => void;
  onOpenParagraphGlossary: (paraNums: number[]) => void;
  onPressGlossaryWord: (item: ReadingGlossaryItem, paraNums: number[]) => void;
  onToggleSentenceNl: (paragraphIndex: number, sentenceIndex: number) => void;
  onToggleSentencePeek: (paragraphIndex: number, sentenceIndex: number) => void;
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
      <SurfaceCard
        tone="elevated"
        padding="md"
        style={[
          styles.paraCard,
          (isPlaying || isPaused) && { borderColor: theme.primaryIndicator },
        ]}
      >
        <View style={[styles.paraHeader, { borderBottomColor: theme.border }]}>
          <Text style={[styles.paraIndexLabel, { color: theme.textMuted }]}>
            Deel {paragraphIndex + 1} van {totalParagraphs}
          </Text>
          <View style={styles.paraHeaderActions}>
            {hasPlayableAudio(paragraph) && (
              <Pill
                label={isPlaying ? "Pauzeer" : isPaused ? "Hervat" : "Luister"}
                size="sm"
                tone={isPlaying ? "solidPrimary" : "primary"}
                bordered
                haptic={isPlaying || isPaused}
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
              isNlRevealed={showAllTranslations || Boolean(revealedSentNl?.[sIdx])}
              isLatinPeeked={Boolean(peekedSentences?.[sIdx])}
              onToggleNl={() => onToggleSentenceNl(paragraphIndex, sIdx)}
              onToggleLatinPeek={() => onToggleSentencePeek(paragraphIndex, sIdx)}
              onPressGlossaryWord={(gItem) => onPressGlossaryWord(gItem, paraNums)}
            />
          );
        })}
      </SurfaceCard>
    );
  }
);

const styles = StyleSheet.create({
  paraCard: {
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
