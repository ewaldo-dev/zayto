import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ArrowRight } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { AlphabetLetterItem } from "../../../core/db/repositories";
import { AudioPlaybackSnapshot } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ContrastTwinHint } from "../engine/scriptLetterMeta";
import { isVowelCarrierLetter } from "../model/alphabetHubModel";
import { AlphabetExampleRow } from "./AlphabetExampleRow";
import { LetterSpeakStudioCard } from "./LetterSpeakStudioCard";

interface LetterPronunciationSectionProps {
  letter: AlphabetLetterItem;
  allLetters: readonly AlphabetLetterItem[];
  pronunciationNote: string;
  contrastTwin: ContrastTwinHint | null;
  audioState: AudioPlaybackSnapshot;
  onSelectLetter: (letter: AlphabetLetterItem) => void;
  onOpenVowelsTab?: () => void;
}

/**
 * Cohesive sound & pronunciation block for LetterDetailModal:
 * - Groups pronunciation notes, contrast twin tip, example words, Begadkefat pairs,
 *   and the secondary opt-in pronunciation mirror (or vowel-tab jump for Olaf).
 */
export const LetterPronunciationSection: React.FC<LetterPronunciationSectionProps> = ({
  letter,
  allLetters,
  pronunciationNote,
  contrastTwin,
  audioState,
  onSelectLetter,
  onOpenVowelsTab,
}) => {
  const theme = useSuryoyeTheme();
  const isVowelCarrier = isVowelCarrierLetter(letter);

  return (
    <View style={styles.sectionWrap}>
      <Text
        style={[styles.sectionTitle, { color: theme.textMuted }]}
        accessibilityRole="header"
      >
        KLANK EN UITSPRAAK
      </Text>

      <View
        style={[
          styles.noteCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.noteText, { color: theme.textPrimary }]}>{pronunciationNote}</Text>
      </View>

      {contrastTwin && (
        <View
          style={[
            styles.contrastCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.contrastSerto, { color: theme.primary }]}>
            {padSertoText(contrastTwin.twinSerto)}
          </Text>
          <View style={styles.contrastCopy}>
            <Text style={[styles.contrastHeading, { color: theme.textMuted }]}>
              LET OP HET VERSCHIL ({contrastTwin.twinSound})
            </Text>
            <Text style={[styles.contrastTip, { color: theme.textPrimary }]}>
              {contrastTwin.tipNl}
            </Text>
          </View>
        </View>
      )}

      {letter.examples.length > 0 && (
        <>
          <Text
            style={[styles.sectionTitle, { color: theme.textMuted }]}
            accessibilityRole="header"
          >
            VOORBEELDWOORDEN
          </Text>
          <View style={styles.exampleList}>
            {letter.examples.map((ex, idx) => {
              const key = `${letter.id}_ex_${idx}`;
              return (
                <AlphabetExampleRow
                  key={key}
                  itemKey={key}
                  example={ex}
                  isLoading={audioState.activeItemId === key && audioState.status === "loading"}
                  isPlaying={audioState.activeItemId === key && audioState.status === "playing"}
                  hasError={audioState.errorItemId === key && audioState.status === "error"}
                />
              );
            })}
          </View>
        </>
      )}

      {letter.begadkefatExamples.length > 0 && (
        <>
          <Text
            style={[styles.sectionTitle, { color: theme.textMuted }]}
            accessibilityRole="header"
          >
            HARD EN ZACHT (BEGADKEFAT)
          </Text>
          <View style={styles.exampleList}>
            {letter.begadkefatExamples.map((ex, idx) => {
              const key = `${letter.id}_beg_${idx}`;
              return (
                <AlphabetExampleRow
                  key={key}
                  itemKey={key}
                  example={ex}
                  isLoading={audioState.activeItemId === key && audioState.status === "loading"}
                  isPlaying={audioState.activeItemId === key && audioState.status === "playing"}
                  hasError={audioState.errorItemId === key && audioState.status === "error"}
                />
              );
            })}
          </View>
        </>
      )}

      <View style={styles.bottomPracticeWrap}>
        {isVowelCarrier && onOpenVowelsTab ? (
          <View
            style={[
              styles.vowelBridgeCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.vowelBridgeTitle, { color: theme.textPrimary }]}>
              Olaf werkt samen met klinkertekens
            </Text>
            <Text style={[styles.vowelBridgeBody, { color: theme.textSecondary }]}>
              Omdat Olaf zelf geen vaste medeklinkerklank heeft, hoor je de klank via het
              klinkerteken dat erboven of eronder staat.
            </Text>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                onOpenVowelsTab();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.vowelBridgeBtn,
                { backgroundColor: theme.primarySoft, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text style={[styles.vowelBridgeBtnText, { color: theme.primary }]}>
                Bekijk de 7 klinkers
              </Text>
              <ArrowRight size={15} color={theme.primary} />
            </Pressable>
          </View>
        ) : (
          <LetterSpeakStudioCard
            key={letter.id}
            letter={letter}
            allLetters={allLetters}
            contrastTwin={contrastTwin}
            mode="reference"
            onSelectLetter={onSelectLetter}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionWrap: {
    width: "100%",
  },
  sectionTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 8,
  },
  noteCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  noteText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  contrastCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
  },
  contrastSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 42,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  contrastCopy: {
    flex: 1,
  },
  contrastHeading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  contrastTip: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  exampleList: {
    gap: 8,
    marginBottom: 8,
  },
  bottomPracticeWrap: {
    marginTop: 10,
  },
  vowelBridgeCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  vowelBridgeTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  vowelBridgeBody: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  vowelBridgeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 2,
  },
  vowelBridgeBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});
