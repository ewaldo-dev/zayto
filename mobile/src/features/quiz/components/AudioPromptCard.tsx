import React from "react";
import { StyleSheet, Text } from "react-native";
import { AudioIconButton, SurfaceCard } from "@suryoye-ui";
import { BoundAudioPlaybackControls } from "../../../components/audio/AudioPlaybackControls";
import { useSuryoyeTheme } from "../../../theme/colors";

interface AudioPromptCardProps {
  /** Id of the played clip, so practice controls can show loading and playing. */
  itemId?: string;
  onPlayNormal: () => void;
  onPlaySlow?: () => void;
  examMode?: boolean;
  playsLeft?: number;
}

export const AudioPromptCard: React.FC<AudioPromptCardProps> = ({
  itemId,
  onPlayNormal,
  onPlaySlow,
  examMode = false,
  playsLeft,
}) => {
  const theme = useSuryoyeTheme();
  const hasLimit = examMode && playsLeft !== undefined;
  const disabled = hasLimit && playsLeft <= 0;

  return (
    <SurfaceCard tone="elevated" padding="lg" style={styles.stimulusCard}>
      {examMode ? (
        <>
          <AudioIconButton
            size="hero"
            variant="solid"
            playingIcon="volume"
            disabled={disabled}
            onPress={onPlayNormal}
            accessibilityLabel="Speel audio af"
          />
          <Text selectable={false} style={[styles.playsLeftText, { color: theme.textMuted }]}>
            {hasLimit
              ? playsLeft > 0
                ? `Nog ${playsLeft}x beluisteren`
                : "Maximum aantal keer afgespeeld"
              : "Tik om opnieuw te beluisteren"}
          </Text>
        </>
      ) : (
        <BoundAudioPlaybackControls
          itemId={itemId}
          size="hero"
          onPlay={onPlayNormal}
          onPlaySlow={onPlaySlow}
        />
      )}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  stimulusCard: {
    alignItems: "center",
    marginBottom: 18,
  },
  playsLeftText: {
    fontFamily: "NotoSans-Regular",
    fontSize: 12,
    marginTop: 12,
  },
});
