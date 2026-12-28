import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Bookmark } from "lucide-react-native";
import { Pill } from "@suryoye-ui";
import { BoundAudioIconButton } from "../../../components/audio/BoundAudioIconButton";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { AlphabetLetterItem } from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { CardAudioTarget, getLetterFormCountLabelNl } from "../model/alphabetHubModel";

interface LetterCardProps {
  letter: AlphabetLetterItem;
  soundDisplay: string;
  audioTarget: CardAudioTarget | null;
  cardWidth?: number;
  isSaved?: boolean;
  onPlayAudio?: (target: CardAudioTarget) => void;
  onPress: (letter: AlphabetLetterItem) => void;
}

/**
 * Uniform 3-anchor alphabet reference tile:
 * 1. Top row: direct sound display (e.g. 'b / v') + live sibling audio playback button.
 * 2. Center: fixed Serto glyph box with Android-safe padding.
 * 3. Bottom: letter name + symmetric form-count indicator ('2 vormen' or '4 vormen').
 */
const LetterCardComponent: React.FC<LetterCardProps> = ({
  letter,
  soundDisplay,
  audioTarget,
  cardWidth,
  isSaved = false,
  onPlayAudio,
  onPress,
}) => {
  const theme = useSuryoyeTheme();
  const isRightOnly = letter.joiningType === "right_only";
  const formCountLabel = getLetterFormCountLabelNl(letter);
  const formCountTone = isRightOnly ? "terracotta" : "neutral";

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

  return (
    <View
      testID={`letter-card-${letter.id}`}
      style={[
        styles.card,
        cardWidth !== undefined && { width: cardWidth },
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: isSaved ? theme.primary : theme.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            onPress(letter);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${letter.nameLat}, klank ${soundDisplay}, ${formCountLabel}${isSaved ? ", bewaard" : ""}`}
          style={({ pressed }) => [styles.soundTapArea, { opacity: pressed ? 0.72 : 1 }]}
        >
          <Text style={[styles.latinChar, { color: theme.primaryText }]}>{soundDisplay}</Text>
        </Pressable>

        {audioTarget ? (
          <BoundAudioIconButton
            itemId={audioTarget.itemKey}
            size="sm"
            variant="soft"
            onPress={handlePlayAudio}
            accessibilityLabel={audioTarget.accessibilityLabelNl}
          />
        ) : (
          <View style={styles.audioSpacer} />
        )}
      </View>

      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          onPress(letter);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${letter.nameLat}, klank ${soundDisplay}, ${formCountLabel}${isSaved ? ", bewaard" : ""}`}
        style={({ pressed }) => [styles.bodyTapArea, { opacity: pressed ? 0.78 : 1 }]}
      >
        <View style={styles.glyphBox}>
          <Text style={[styles.sertoGlyph, { color: theme.textPrimary }]}>
            {padSertoText(letter.sertoIsolated)}
          </Text>
        </View>

        <Text style={[styles.nameText, { color: theme.textPrimary }]}>{letter.nameLat}</Text>

        <View style={styles.footerRow}>
          <Pill label={formCountLabel} size="xs" tone={formCountTone} />
          {isSaved && (
            <Bookmark
              size={11}
              color={theme.primaryText}
              fill={theme.primary}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          )}
        </View>
      </Pressable>
    </View>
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
    minHeight: 28,
  },
  soundTapArea: {
    flex: 1,
    minWidth: 0,
  },
  bodyTapArea: {
    width: "100%",
    alignItems: "center",
  },
  latinChar: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    lineHeight: 17,
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  audioSpacer: {
    width: 28,
    height: 28,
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
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
});
