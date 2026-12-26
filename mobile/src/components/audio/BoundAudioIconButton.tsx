import React from "react";
import { useAudioPlaybackState } from "../../engine/useAudioPlaybackState";
import { AudioIconButton, AudioIconButtonProps } from "../suryoye-ui/AudioIconButton";

export interface BoundAudioIconButtonProps extends Omit<
  AudioIconButtonProps,
  "playing" | "loading"
> {
  itemId: string;
  stopAccessibilityLabel?: string;
}

/**
 * Self-contained AudioIconButton that subscribes to `useAudioPlaybackState()`
 * for a single `itemId`, keeping parent screens and canvases from re-rendering
 * on playback state transitions.
 */
export const BoundAudioIconButton: React.FC<BoundAudioIconButtonProps> = ({
  itemId,
  stopAccessibilityLabel = "Stop audio",
  accessibilityLabel,
  ...rest
}) => {
  const audioState = useAudioPlaybackState();
  const isPlaying = audioState.activeItemId === itemId && audioState.status === "playing";
  const isLoading = audioState.activeItemId === itemId && audioState.status === "loading";

  return (
    <AudioIconButton
      {...rest}
      playing={isPlaying}
      loading={isLoading}
      accessibilityLabel={isPlaying ? stopAccessibilityLabel : accessibilityLabel}
    />
  );
};
