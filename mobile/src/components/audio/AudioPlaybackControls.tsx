import React from "react";
import { StyleSheet, View } from "react-native";
import { Turtle } from "lucide-react-native";
import { AudioIconButton, Pill, PILL_ICON_SIZE, PILL_ROW_HIT_SLOP } from "@suryoye-ui";
import {
  type AudioPlaybackRate,
  useAudioItemPlaybackRate,
  useAudioItemPlaybackStatus,
} from "../../engine/useAudioPlaybackState";
import { useSuryoyeTheme } from "../../theme/colors";

export interface AudioPlaybackControlsProps {
  size: "compact" | "hero";
  onPlay: () => void;
  onPlaySlow?: () => void;
  /** Rate of the clip that is loading or playing, or null when none is. */
  activeRate?: AudioPlaybackRate | null;
  /** Only the control matching `activeRate` waits, so the other speed stays available. */
  loading?: boolean;
  disabled?: boolean;
}

/**
 * Listen button with its slow (0.75x) companion: stacked under a hero button, or side by
 * side when compact. The pill names the action, because a bare "0.75x" reads as the current speed.
 * Pressing either control again replays, so it never offers "stop".
 * Haptics are owned by the audio manager.
 */
export const AudioPlaybackControls: React.FC<AudioPlaybackControlsProps> = ({
  size,
  onPlay,
  onPlaySlow,
  activeRate = null,
  loading = false,
  disabled = false,
}) => {
  const theme = useSuryoyeTheme();
  const isHero = size === "hero";
  const isSlowActive = activeRate === 0.75;
  const isSlowLoading = loading && isSlowActive;
  const pillSize = isHero ? "md" : "sm";
  const slowIconColor = disabled
    ? theme.disabledText
    : isSlowActive
      ? theme.primaryText
      : theme.textSecondary;

  return (
    <View style={isHero ? styles.hero : styles.compact}>
      <AudioIconButton
        size={isHero ? "hero" : "lg"}
        variant={isHero ? "solid" : "soft"}
        playingIcon="volume"
        playing={activeRate === 1 && !loading}
        loading={loading && !isSlowLoading}
        disabled={disabled}
        onPress={onPlay}
        accessibilityLabel="Beluister uitspraak"
      />

      {onPlaySlow && (
        <Pill
          label="Langzaam afspelen"
          size={pillSize}
          tone={isSlowActive ? "primary" : "elevated"}
          bordered
          selected={isSlowActive}
          disabled={disabled}
          loading={isSlowLoading}
          hitSlop={PILL_ROW_HIT_SLOP}
          onPress={onPlaySlow}
          accessibilityLabel="Langzaam afspelen"
          leadingIcon={<Turtle size={PILL_ICON_SIZE[pillSize]} color={slowIconColor} />}
        />
      )}
    </View>
  );
};

interface BoundAudioPlaybackControlsProps extends Pick<
  AudioPlaybackControlsProps,
  "size" | "onPlay" | "onPlaySlow"
> {
  /** Must equal the id the callbacks pass to `suraytAudio.playPronunciation`. */
  itemId?: string;
}

/** `AudioPlaybackControls` that follows the shared audio manager for one `itemId`. */
export const BoundAudioPlaybackControls: React.FC<BoundAudioPlaybackControlsProps> = ({
  itemId,
  ...rest
}) => {
  const status = useAudioItemPlaybackStatus(itemId);
  const activeRate = useAudioItemPlaybackRate(itemId);

  return <AudioPlaybackControls {...rest} activeRate={activeRate} loading={status === "loading"} />;
};

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: 12 },
  compact: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
});
