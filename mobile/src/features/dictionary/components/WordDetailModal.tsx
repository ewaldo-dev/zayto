import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ArrowLeft, BookText, ChevronDown, Layers } from "lucide-react-native";
import { AudioIconButton } from "../../../components/suryoye-ui/AudioIconButton";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { Pill } from "../../../components/suryoye-ui/Pill";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import type { DictionaryWordEntry } from "../../../core/db/repositories/WordRepository";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import type { WordRow } from "../../../db/schema";
import { suraytAudio } from "../../../engine/audio";
import { useAudioPlaybackState } from "../../../engine/useAudioPlaybackState";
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
  const audioState = useAudioPlaybackState();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const viewportHeightRef = useRef(0);
  const contentHeightRef = useRef(0);
  const scrollOffsetYRef = useRef(0);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const wordId = entry?.word.id ?? null;
  const [trackedWordId, setTrackedWordId] = useState<string | null>(wordId);

  if (wordId !== trackedWordId) {
    setTrackedWordId(wordId);
    setHasMoreBelow(false);
  }

  const recomputeHasMoreBelow = useCallback(() => {
    const viewport = viewportHeightRef.current;
    const content = contentHeightRef.current;
    const offset = scrollOffsetYRef.current;
    const next = content > viewport + 16 && offset + viewport < content - 16;
    setHasMoreBelow((prev) => (prev === next ? prev : next));
  }, []);

  useEffect(() => {
    viewportHeightRef.current = 0;
    contentHeightRef.current = 0;
    scrollOffsetYRef.current = 0;
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    suraytAudio.stop();
    return () => {
      suraytAudio.stop();
    };
  }, [wordId]);

  const handleClose = useCallback(() => {
    viewportHeightRef.current = 0;
    contentHeightRef.current = 0;
    scrollOffsetYRef.current = 0;
    setHasMoreBelow(false);
    suraytAudio.stop();
    onClose();
  }, [onClose]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffsetYRef.current = event.nativeEvent.contentOffset.y;
      recomputeHasMoreBelow();
    },
    [recomputeHasMoreBelow]
  );

  const handleViewportLayout = useCallback(
    (height: number) => {
      viewportHeightRef.current = height;
      recomputeHasMoreBelow();
    },
    [recomputeHasMoreBelow]
  );

  const handleContentSizeChange = useCallback(
    (_w: number, h: number) => {
      contentHeightRef.current = h;
      recomputeHasMoreBelow();
    },
    [recomputeHasMoreBelow]
  );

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

  const isWordLoading = audioState.activeItemId === word.id && audioState.status === "loading";
  const isWordPlaying = audioState.activeItemId === word.id && audioState.status === "playing";
  const hasWordAudioError = audioState.errorItemId === word.id && audioState.status === "error";

  const headerLeading =
    previousEntry && onNavigateBack ? (
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          suraytAudio.stop();
          onNavigateBack();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Terug naar ${previousEntry.word.translationNl}`}
        style={({ pressed }) => [
          styles.backPill,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <ArrowLeft size={13} color={theme.primaryText} />
        <Text style={[styles.backPillText, { color: theme.primaryText }]} numberOfLines={1}>
          Terug naar {previousEntry.word.translationNl}
        </Text>
      </Pressable>
    ) : (
      <Pill label={statusLabel} tone={statusTone} size="xs" />
    );

  const headerTrailing = Boolean(word.audioUrl || word.audioAltUrl) ? (
    <AudioIconButton
      onPress={() => {
        suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl);
      }}
      playing={isWordPlaying}
      loading={isWordLoading}
      size="lg"
      accessibilityLabel={isWordPlaying ? "Stop uitspraak" : "Beluister uitspraak"}
    />
  ) : undefined;

  return (
    <BottomSheet
      visible
      onClose={handleClose}
      ownBottomPadding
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
        />
      }
    >
      {({ bottomPadding }) => (
        <>
          {hasWordAudioError && (
            <Text style={[styles.audioErrorBanner, { color: theme.terracottaText }]}>
              Audio niet beschikbaar
            </Text>
          )}

          <ScrollView
            ref={scrollViewRef}
            testID="word-detail-scroll"
            style={styles.scrollView}
            contentContainerStyle={[
              styles.body,
              { paddingBottom: hasMoreBelow ? 18 : Math.max(18, bottomPadding) },
            ]}
            showsVerticalScrollIndicator
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            onLayout={(e) => handleViewportLayout(e.nativeEvent.layout.height)}
            onContentSizeChange={handleContentSizeChange}
            onScroll={handleScroll}
            scrollEventThrottle={32}
          >
            <View style={styles.heroBlock}>
              {sertoDisplay.length > 0 && (
                <Text style={[HERO_SERTO_STYLE, styles.heroSerto, { color: theme.textPrimary }]}>
                  {sertoDisplay}
                </Text>
              )}
              <Text style={[styles.heroLatin, { color: theme.textSecondary }]}>{latinDisplay}</Text>
              <Text style={[styles.heroNl, { color: theme.textPrimary }]}>
                {word.translationNl}
              </Text>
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
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  suraytAudio.stop();
                  onOpenConjugations(word);
                }}
                accessibilityRole="button"
                accessibilityLabel="Bekijk vervoegingen"
                style={({ pressed }) => [
                  styles.conjugationBtn,
                  {
                    backgroundColor: theme.oliveSoft,
                    borderColor: theme.olive,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <BookText size={16} color={theme.oliveText} />
                <Text style={[styles.conjugationBtnText, { color: theme.oliveText }]}>
                  Bekijk werkwoordvervoegingen
                </Text>
              </Pressable>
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
                audioState={audioState}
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
          </ScrollView>

          {hasMoreBelow && (
            <View
              pointerEvents="none"
              testID="word-detail-scroll-hint"
              style={[
                styles.scrollHintBar,
                {
                  borderTopColor: theme.border,
                  backgroundColor: theme.surfaceElevated,
                  paddingBottom: bottomPadding,
                },
              ]}
            >
              <ChevronDown size={14} color={theme.textMuted} />
              <Text style={[styles.scrollHintText, { color: theme.textMuted }]}>
                Scroll voor meer
              </Text>
            </View>
          )}
        </>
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
    marginBottom: 6,
    textAlign: "right",
  },
  scrollView: {
    flexGrow: 0,
    flexShrink: 1,
  },
  body: {
    paddingBottom: 18,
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
  conjugationBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  conjugationBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  scrollHintBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    marginTop: 4,
  },
  scrollHintText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
  },
  backPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: "90%",
  },
  backPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    flexShrink: 1,
  },
  inlineStatusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
});
