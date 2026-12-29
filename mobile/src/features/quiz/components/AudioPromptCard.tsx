import React from "react";
import { StyleSheet, Text } from "react-native";
import { SurfaceCard } from "@suryoye-ui";
import { BoundAudioPlaybackControls } from "../../../components/audio/AudioPlaybackControls";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface AudioPromptCardProps {
  /** Id of the played clip, so the controls can show loading and playing. */
  itemId?: string;
  onPlayNormal: () => void;
  onPlaySlow?: () => void;
  /** Exams offer the normal speed only. */
  examMode?: boolean;
}

export const AudioPromptCard: React.FC<AudioPromptCardProps> = ({
  itemId,
  onPlayNormal,
  onPlaySlow,
  examMode = false,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <SurfaceCard tone="elevated" padding="lg" style={styles.stimulusCard}>
      <BoundAudioPlaybackControls
        itemId={itemId}
        size="hero"
        onPlay={onPlayNormal}
        onPlaySlow={examMode ? undefined : onPlaySlow}
      />
      {examMode && (
        <Text selectable={false} style={[styles.replayHint, { color: theme.textMuted }]}>
          Tik om opnieuw te beluisteren
        </Text>
      )}
    </SurfaceCard>
  );
};

const styles = StyleSheet.create({
  stimulusCard: {
    alignItems: "center",
    marginBottom: 18,
  },
  replayHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 12,
  },
});
