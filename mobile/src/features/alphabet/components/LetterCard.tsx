import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Bookmark, Volume2 } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { AlphabetLetterItem } from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { useAudioItemPlaybackStatus } from "../../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { CardAudioTarget, getLetterFormCountLabelNl } from "../model/alphabetHubModel";

interface LetterCardProps {
  letter: AlphabetLetterItem;
  soundDisplay: string;
  audioTarget: CardAudioTarget | null;
  cardWidth?: number;
  isSaved?: boolean;
  isAudioLoading?: boolean;
  isAudioPlaying?: boolean;
  onPlayAudio?: (target: CardAudioTarget) => void;
  onPress: (letter: AlphabetLetterItem) => void;
}

/**
 * Uniform 3-anchor alphabet reference tile:
 * 1. Top row: direct sound display (e.g. 'b / v') + live audio playback button.
 * 2. Center: fixed Serto glyph box with Android-safe padding.
 * 3. Bottom: letter name + symmetric form-count indicator ('2 vormen' or '4 vormen').
 */
const LetterCardComponent: React.FC<LetterCardProps> = ({
  letter,
  soundDisplay,
  audioTarget,
  cardWidth,
  isSaved = false,
  isAudioLoading,
  isAudioPlaying,
  onPlayAudio,
  onPress,
}) => {
  const theme = useSuryoyeTheme();
  const isRightOnly = letter.joiningType === "right_only";
  const formCountLabel = getLetterFormCountLabelNl(letter);

  const hasExplicitAudioProps = isAudioLoading !== undefined || isAudioPlaying !== undefined;
  const itemStatus = useAudioItemPlaybackStatus(
    hasExplicitAudioProps ? null : (audioTarget?.itemKey ?? null)
  );
  const isLoading =
    Boolean(audioTarget) &&
    (isAudioLoading !== undefined ? isAudioLoading : itemStatus === "loading");
  const isPlaying =
    Boolean(audioTarget) &&
    (isAudioPlaying !== undefined ? isAudioPlaying : itemStatus === "playing");

  const handlePlayAudio = () => {
    if (!audioTarget) return;
    if (onPlayAudio) {
      onPlayAudio(audioTarget);
      return;
    }
    suraytAudio.togglePronunciation(
      audioTarget.itemKey,
      audioTarget.audioUrl,
      1.0,
      audioTarget.audioAltUrl
    );
  };

  const audioBtnBg = isPlaying
    ? theme.olive
    : audioTarget?.isExampleWord
      ? theme.oliveSoft
      : theme.primarySoft;
  const audioIconColor = isPlaying
    ? theme.onOlive
    : audioTarget?.isExampleWord
      ? theme.oliveText
      : theme.primaryText;

  return (
    <Pressable
      onPress={() => {
        triggerSelectionHaptic();
        onPress(letter);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${letter.nameLat}, klank ${soundDisplay}, ${formCountLabel}`}
      testID={`letter-card-${letter.id}`}
      style={({ pressed }) => [
        styles.card,
        cardWidth !== undefined && { width: cardWidth },
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: isSaved ? theme.primary : theme.border,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <Text style={[styles.latinChar, { color: theme.primaryText }]}>{soundDisplay}</Text>

        {audioTarget ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              handlePlayAudio();
            }}
            hitSlop={8}
            style={[styles.audioBtn, { backgroundColor: audioBtnBg }]}
            accessibilityRole="button"
            accessibilityLabel={audioTarget.accessibilityLabelNl}
            accessibilityState={{ busy: isLoading }}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={audioIconColor} />
            ) : (
              <Volume2 size={13} color={audioIconColor} />
            )}
          </Pressable>
        ) : (
          <View style={styles.audioSpacer} />
        )}
      </View>

      <View style={styles.glyphBox}>
        <Text style={[styles.sertoGlyph, { color: theme.textPrimary }]}>
          {padSertoText(letter.sertoIsolated)}
        </Text>
      </View>

      <Text style={[styles.nameText, { color: theme.textPrimary }]} numberOfLines={1}>
        {letter.nameLat}
      </Text>

      <View style={styles.footerRow}>
        <View
          style={[
            styles.formPill,
            { backgroundColor: isRightOnly ? theme.terracottaSoft : theme.surface },
          ]}
        >
          <Text
            style={[
              styles.formPillText,
              { color: isRightOnly ? theme.terracottaText : theme.textMuted },
            ]}
            numberOfLines={1}
          >
            {formCountLabel}
          </Text>
        </View>
        {isSaved && (
          <Bookmark
            size={11}
            color={theme.primaryText}
            fill={theme.primary}
            accessibilityLabel="Bewaarde letter"
          />
        )}
      </View>
    </Pressable>
  );
};

export const LetterCard = React.memo(LetterCardComponent);

const styles = StyleSheet.create({
  card: {
    width: "31.2%",
    borderRadius: 16,
    borderWidth: 1,
    paddingTop: 8,
    paddingBottom: 9,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  topRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 4,
    minHeight: 26,
  },
  latinChar: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 17,
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  audioBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  audioSpacer: {
    width: 26,
    height: 26,
    flexShrink: 0,
  },
  glyphBox: {
    minHeight: 56,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  sertoGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 36,
    lineHeight: 54,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  nameText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    textAlign: "center",
    width: "100%",
  },
  footerRow: {
    marginTop: 5,
    minHeight: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  formPill: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  formPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
  },
});
