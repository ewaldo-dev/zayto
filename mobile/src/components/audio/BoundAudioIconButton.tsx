import React from "react";
import { useAudioItemPlaybackStatus } from "../../engine/useAudioPlaybackState";
import { AudioIconButton, AudioIconButtonProps } from "../suryoye-ui/AudioIconButton";

export interface BoundAudioIconButtonProps extends Omit<
  AudioIconButtonProps,
  "playing" | "loading"
> {
  itemId: string;
  stopAccessibilityLabel?: string;
}

/**
 * Self-contained AudioIconButton that subscribes selectively to playback status
 * for a single `itemId`, keeping parent screens and sibling rows from re-rendering
 * on unrelated playback transitions.
 */
export const BoundAudioIconButton: React.FC<BoundAudioIconButtonProps> = ({
  itemId,
  stopAccessibilityLabel = "Stop audio",
  accessibilityLabel,
  ...rest
}) => {
  const status = useAudioItemPlaybackStatus(itemId);
  const isPlaying = status === "playing";
  const isLoading = status === "loading";

  return (
    <AudioIconButton
      {...rest}
      playing={isPlaying}
      loading={isLoading}
      accessibilityLabel={isPlaying ? stopAccessibilityLabel : accessibilityLabel}
    />
  );
};
