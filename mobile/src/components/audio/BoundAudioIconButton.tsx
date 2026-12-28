import React from "react";
import { AudioIconButton, AudioIconButtonProps } from "@suryoye-ui";
import { useAudioItemPlaybackStatus } from "../../engine/useAudioPlaybackState";

export interface BoundAudioIconButtonProps extends Omit<
  AudioIconButtonProps,
  "playing" | "loading" | "paused"
> {
  itemId: string;
  stopAccessibilityLabel?: string;
}

/**
 * Self-contained AudioIconButton that subscribes selectively to playback status
 * for a single `itemId`, keeping parent screens and sibling rows from re-rendering
 * on unrelated playback transitions. Keeps `onPress` optional so non-interactive
 * status-bound indicators (e.g. inside a table cell Pressable) never nest pressables.
 */
export const BoundAudioIconButton: React.FC<BoundAudioIconButtonProps> = ({
  itemId,
  stopAccessibilityLabel,
  accessibilityLabel,
  ...rest
}) => {
  const status = useAudioItemPlaybackStatus(itemId);
  const isPlaying = status === "playing";
  const isLoading = status === "loading";

  const defaultPlayingLabel = rest.playingIcon === "pause" ? "Pauzeer audio" : "Stop audio";
  const resolvedLabel =
    rest.onPress && isPlaying
      ? (stopAccessibilityLabel ?? defaultPlayingLabel)
      : accessibilityLabel;

  return (
    <AudioIconButton
      {...rest}
      playing={isPlaying}
      loading={isLoading}
      accessibilityLabel={resolvedLabel}
    />
  );
};
