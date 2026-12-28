import React, { useCallback, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowLeft, BookText, Layers } from "lucide-react-native";
import { BottomSheet, Pill, PILL_ROW_HIT_SLOP, SheetHeader, SuryoyeButton } from "@suryoye-ui";
import type { DictionaryWordEntry } from "../../../core/db/repositories/WordRepository";
import type { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { useAudioItemPlaybackStatus } from "../../../engine/useAudioPlaybackState";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import type { WordDetailContext } from "../wordContextGraph";
import { WordDetailChipSection } from "./WordDetailChipSection";
import { WordDetailExamplesCard } from "./WordDetailExamplesCard";
import { WordDetailMetaStrip } from "./WordDetailMetaStrip";
import { WordDetailPracticeBar } from "./WordDetailPracticeBar";

interface WordDetailModalProps {
  entry: DictionaryWordEntry | null;
  context: WordDetailContext | null;
  previousEntry?: DictionaryWordEntry | null;
  activeLessonOrder?: number | null;
  onClose: () => void;
  onNavigateBack?: () => void;
  onOpenConjugations: (word: WordRow) => void;
  onOpenWrite?: (word: WordRow) => void;
  onSelectRelatedWord: (wordId: string) => void;
}

const HERO_SERTO_STYLE = getSertoTextStyle("xl", false);

/**
 * Bottom-sheet modal presenting verified dictionary context for a tapped word:
 * vocalized Serto (RTL aligned), Latin transliteration, Dutch meaning, SRS state,
 * verified grammar attributes, conjugations, strictly matched example sentences,
 * and related words with smooth native scrolling and live audio controls.
 */
export const WordDetailModal: React.FC<WordDetailModalProps> = ({
  entry,
  context,
  previousEntry,
  activeLessonOrder,
  onClose,
  onNavigateBack,
  onOpenConjugations,
  onOpenWrite,
  onSelectRelatedWord,
}) => {
  const theme = useSuryoyeTheme();
  const wordId = entry?.word.id ?? null;
  const wordAudioStatus = useAudioItemPlaybackStatus(wordId);

  useEffect(() => {
    suraytAudio.stop();
    return () => {
      suraytAudio.stop();
    };
  }, [wordId]);

  const handleClose = useCallback(() => {
    suraytAudio.stop();
    onClose();
  }, [onClose]);

  if (!entry) return null;

  const { word, learningState, repetitions, hasConjugations } = entry;
  const sertoDisplay = padSertoText(cleanSertoDisplay(word.suraytSerto));
  const latinDisplay = cleanLatinDisplay(word.suraytLat);

  const statusLabel =
    learningState === "mastered"
      ? `Beheerst (${repetitions}x herhaald)`
      : learningState === "learning"
        ? `In oefening (${repetitions}x herhaald)`
        : "Nog niet geoefend";

  const statusTone =
    learningState === "mastered" ? "olive" : learningState === "learning" ? "gold" : "neutral";

  const hasWordAudioError = wordAudioStatus === "error";

  const headerLeading =
    previousEntry && onNavigateBack ? (
      <Pill
        label={`Terug naar ${previousEntry.word.translationNl}`}
        size="sm"
        tone="neutral"
        bordered
        haptic
        accessibilityLabel={`Terug naar ${previousEntry.word.translationNl}`}
        leadingIcon={<ArrowLeft size={13} color={theme.textSecondary} />}
        hitSlop={PILL_ROW_HIT_SLOP}
        onPress={() => {
          suraytAudio.stop();
          onNavigateBack();
        }}
        style={styles.backPill}
      />
    ) : (
      <Pill label={statusLabel} tone={statusTone} size="xs" />
    );

  const headerTrailing = Boolean(word.audioUrl || word.audioAltUrl) ? (
    <BoundAudioIconButton
      itemId={word.id}
      onPress={() => {
        suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl);
      }}
      size="lg"
      accessibilityLabel="Beluister uitspraak"
      stopAccessibilityLabel="Stop uitspraak"
    />
  ) : undefined;

  return (
    <BottomSheet
      testID="word-detail"
      visible
      onClose={handleClose}
      scrollable
      scrollHint
      scrollResetKey={word.id}
      scrollContentContainerStyle={styles.body}
      maxHeight="86%"
      bottomInsetExtra={20}
      minBottomPadding={28}
      backdropAccessibilityLabel="Sluit woorddetails"
      header={
        <SheetHeader
          leading={headerLeading}
          trailing={headerTrailing}
          closeVariant="plain"
          onClose={handleClose}
          style={styles.headerSpacing}
        >
          {hasWordAudioError && (
            <Text style={[styles.audioErrorBanner, { color: theme.terracottaText }]}>
              Audio niet beschikbaar
            </Text>
          )}
        </SheetHeader>
      }
    >
      <View style={styles.heroBlock}>
        {sertoDisplay.length > 0 && (
          <Text style={[HERO_SERTO_STYLE, styles.heroSerto, { color: theme.textPrimary }]}>
            {sertoDisplay}
          </Text>
        )}
        <Text style={[styles.heroLatin, { color: theme.textSecondary }]}>{latinDisplay}</Text>
        <Text style={[styles.heroNl, { color: theme.textPrimary }]}>{word.translationNl}</Text>
      </View>

      <WordDetailMetaStrip
        entry={entry}
        activeLessonOrder={activeLessonOrder}
        theme={theme}
      />

      <WordDetailPracticeBar
        key={`practice_${word.id}`}
        word={word}
        latinDisplay={latinDisplay}
        hasSerto={sertoDisplay.length > 0}
        theme={theme}
        onOpenWrite={onOpenWrite}
      />

      {previousEntry && onNavigateBack && (
        <View style={styles.inlineStatusRow}>
          <Pill label={statusLabel} tone={statusTone} size="xs" />
        </View>
      )}

      {hasConjugations && (
        <SuryoyeButton
          label="Bekijk werkwoordvervoegingen"
          variant="secondary"
          haptic="selection"
          icon={<BookText size={16} color={theme.textPrimary} />}
          onPress={() => {
            suraytAudio.stop();
            onOpenConjugations(word);
          }}
        />
      )}

      {context && (
        <WordDetailChipSection
          title="Opgebouwd uit"
          icon={<Layers size={14} color={theme.primaryText} />}
          entries={context.componentWords}
          showStatusDot
          theme={theme}
          onSelectWord={onSelectRelatedWord}
        />
      )}

      {context && (
        <WordDetailExamplesCard
          key={`examples_${word.id}`}
          targetWord={word}
          expressions={context.expressions}
          sentences={context.exampleSentences}
          theme={theme}
          onSelectExpression={onSelectRelatedWord}
        />
      )}

      {context && (
        <WordDetailChipSection
          title="Verwante woorden"
          entries={context.relatedWords}
          theme={theme}
          onSelectWord={onSelectRelatedWord}
        />
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  headerSpacing: {
    marginBottom: 10,
  },
  audioErrorBanner: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 6,
    textAlign: "right",
  },
  body: {
    gap: 14,
  },
  heroBlock: {
    alignItems: "stretch",
    gap: 3,
  },
  heroSerto: {
    alignSelf: "stretch",
    textAlign: "right",
  },
  heroLatin: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 16,
  },
  heroNl: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    marginTop: 2,
  },
  inlineStatusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  backPill: {
    flexShrink: 1,
    minWidth: 0,
  },
});
