import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AudioIconButton } from "@suryoye-ui";
import { AlphabetExampleItem } from "../../../core/db/repositories";
import { suraytAudio } from "../../../engine/audio";
import { useAudioItemPlaybackStatus } from "../../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../../theme/colors";
import { cleanSertoDisplay, padSertoText, SURAYT_FONTS } from "../../../theme/typography";

interface AlphabetExampleRowProps {
  example: AlphabetExampleItem;
  itemKey: string;
  isLoading?: boolean;
  isPlaying?: boolean;
  hasError?: boolean;
  ownerToken?: symbol;
  showNoAudioTag?: boolean;
}

/**
 * Shared example-word row with toggleable audio playback, loading/playing/error states,
 * and Android-safe Serto typography for LetterDetailModal and VowelTabView.
 */
export const AlphabetExampleRow: React.FC<AlphabetExampleRowProps> = ({
  example,
  itemKey,
  isLoading: isLoadingProp,
  isPlaying: isPlayingProp,
  hasError: hasErrorProp,
  ownerToken,
  showNoAudioTag = true,
}) => {
  const theme = useSuryoyeTheme();
  const hasAudio = Boolean(example.audioUrl || example.audioAltUrl);
  const hasExplicitAudioProps =
    isLoadingProp !== undefined || isPlayingProp !== undefined || hasErrorProp !== undefined;
  const itemStatus = useAudioItemPlaybackStatus(
    hasExplicitAudioProps || !hasAudio ? null : itemKey
  );
  const isLoading = isLoadingProp !== undefined ? isLoadingProp : itemStatus === "loading";
  const isPlaying = isPlayingProp !== undefined ? isPlayingProp : itemStatus === "playing";
  const hasError = hasErrorProp !== undefined ? hasErrorProp : itemStatus === "error";

  return (
    <Pressable
      disabled={!hasAudio}
      onPress={() => {
        if (hasAudio) {
          suraytAudio.togglePronunciation(
            itemKey,
            example.audioUrl,
            1.0,
            example.audioAltUrl,
            ownerToken ? { ownerToken } : undefined
          );
        }
      }}
      accessibilityRole={hasAudio ? "button" : "text"}
      accessibilityLabel={
        hasAudio
          ? `Beluister voorbeeldwoord ${example.suraytLat}, ${example.translationNl}`
          : `Voorbeeldwoord ${example.suraytLat}, ${example.translationNl}, geen audio`
      }
      accessibilityState={hasAudio ? { busy: isLoading } : undefined}
      style={({ pressed }) => [
        styles.exampleRow,
        {
          backgroundColor: theme.surface,
          borderColor: isPlaying ? theme.primary : theme.border,
          opacity: pressed && hasAudio ? 0.78 : 1,
        },
      ]}
    >
      <View style={styles.exampleLeft}>
        <Text style={[styles.exampleLatin, { color: theme.textPrimary }]}>{example.suraytLat}</Text>
        {Boolean(example.translationNl) && (
          <Text style={[styles.exampleNl, { color: theme.textSecondary }]}>
            {example.translationNl}
          </Text>
        )}
        {hasError && (
          <Text
            style={[styles.audioErrorInline, { color: theme.errorText }]}
            accessibilityLiveRegion="polite"
          >
            Audio niet beschikbaar (controleer verbinding)
          </Text>
        )}
      </View>
      <View style={styles.exampleRight}>
        {Boolean(example.suraytSerto) && (
          <Text style={[styles.exampleSerto, { color: theme.textPrimary }]}>
            {padSertoText(cleanSertoDisplay(example.suraytSerto))}
          </Text>
        )}
        {hasAudio ? (
          <AudioIconButton playing={isPlaying} loading={isLoading} playingIcon="volume" size="sm" />
        ) : showNoAudioTag ? (
          <Text style={[styles.noAudioTag, { color: theme.textMuted }]}>Geen opname</Text>
        ) : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  exampleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  exampleLeft: {
    flex: 1,
    paddingRight: 10,
  },
  exampleLatin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  exampleNl: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    marginTop: 2,
  },
  audioErrorInline: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 3,
  },
  exampleRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  exampleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 23,
    lineHeight: 36,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  noAudioTag: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
  },
});
