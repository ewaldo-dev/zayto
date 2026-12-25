import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { ArrowLeftRight } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { AlphabetLetterItem, wordRepository } from "../../../core/db/repositories";
import { WordRow } from "../../../db/schema";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { SpeakingStudioCard } from "../../../components/exercises/SpeakingStudioCard";
import {
  DEFAULT_LETTER_MIN_RECORD_MS,
  DEFAULT_LETTER_NATIVE_MS,
  DEFAULT_WORD_NATIVE_MS,
  ShadowPrompt,
} from "../../quiz/model/shadowPrompt";
import { ContrastTwinHint } from "../engine/scriptLetterMeta";
import {
  ALL_SPEAK_ANCHOR_WORD_IDS,
  buildSingleLetterSpeakPrompt,
} from "../engine/scriptPronunciationMeta";

interface LetterSpeakStudioCardProps {
  letter: AlphabetLetterItem;
  allLetters: readonly AlphabetLetterItem[];
  contrastTwin: ContrastTwinHint | null;
  mode?: "practice" | "reference";
  onSelectLetter: (letter: AlphabetLetterItem) => void;
  onSpeakingStateChanged?: () => void;
}

/**
 * Thin alphabet wrapper around the shared SpeakingStudioCard adding a 1-tap contrast-twin jump.
 */
export const LetterSpeakStudioCard: React.FC<LetterSpeakStudioCardProps> = ({
  letter,
  allLetters,
  contrastTwin,
  mode = "reference",
  onSelectLetter,
  onSpeakingStateChanged,
}) => {
  const theme = useSuryoyeTheme();

  const anchorWordMap = useMemo(() => {
    const words = wordRepository.getByIds([...ALL_SPEAK_ANCHOR_WORD_IDS]);
    const map = new Map<string, WordRow>();
    for (const w of words) map.set(w.id, w);
    return map;
  }, []);

  const speakPrompt = useMemo(
    () => buildSingleLetterSpeakPrompt(letter, anchorWordMap),
    [letter, anchorWordMap]
  );

  const shadowPrompt = useMemo<ShadowPrompt | null>(() => {
    if (!speakPrompt) return null;
    return {
      id: `studio_${speakPrompt.id}`,
      audioUrl: speakPrompt.audioUrl,
      audioAltUrl: speakPrompt.audioAltUrl,
      minRecordMs: DEFAULT_LETTER_MIN_RECORD_MS,
      nativePlaybackMs:
        speakPrompt.audioSourceKind === "letter_name"
          ? DEFAULT_LETTER_NATIVE_MS
          : DEFAULT_WORD_NATIVE_MS,
    };
  }, [speakPrompt]);

  const twinLetter = useMemo(
    () =>
      contrastTwin
        ? (allLetters.find((l) => l.orderSyriac === contrastTwin.twinOrder) ?? null)
        : null,
    [allLetters, contrastTwin]
  );

  if (!speakPrompt || !shadowPrompt) return null;

  return (
    <SpeakingStudioCard
      key={letter.id}
      itemId={letter.id}
      itemKind="letter"
      shadowPrompt={shadowPrompt}
      promptLabelNl={speakPrompt.audioSourceLabelNl}
      subtitleTagNl={speakPrompt.articulationZoneNl}
      kinestheticCheckNl={speakPrompt.kinestheticCheckNl}
      contrastTipNl={speakPrompt.dutchContrastWarningNl}
      mode={mode}
      onSpeakingStateChanged={onSpeakingStateChanged}
      footerSlot={
        twinLetter ? (
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              onSelectLetter(twinLetter);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.twinJumpBtn,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <ArrowLeftRight size={14} color={theme.primaryText} />
            <Text style={[styles.twinJumpSerto, { color: theme.primaryText }]}>
              {padSertoText(twinLetter.sertoIsolated)}
            </Text>
            <Text style={[styles.twinJumpText, { color: theme.textPrimary }]}>
              Vergelijk met {contrastTwin?.twinNameNl}
            </Text>
          </Pressable>
        ) : null
      }
    />
  );
};

const styles = StyleSheet.create({
  twinJumpBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  twinJumpSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 28,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  twinJumpText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
});
