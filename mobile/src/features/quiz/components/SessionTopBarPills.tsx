import React from "react";
import { MicOff, PenOff, Volume2, VolumeX } from "lucide-react-native";
import { Pill, PILL_ICON_SIZE, PILL_ROW_HIT_SLOP } from "@suryoye-ui";
import { SILENT_MODE_LABEL_NL } from "../../../core/config/learningPreferencesCopy";
import { useSuryoyeTheme } from "../../../theme/colors";

interface SessionSoundPillProps {
  silentMode: boolean;
  /** Owns the haptic, because a failed preference write must stay silent. */
  onToggle: () => void;
}

/** Switches silent mode in the top bar of a practice session. */
export const SessionSoundPill: React.FC<SessionSoundPillProps> = ({ silentMode, onToggle }) => {
  const theme = useSuryoyeTheme();
  const SoundIcon = silentMode ? VolumeX : Volume2;
  return (
    <Pill
      label={silentMode ? "Stil" : "Geluid"}
      tone={silentMode ? "elevated" : "neutral"}
      bordered
      hitSlop={PILL_ROW_HIT_SLOP}
      onPress={onToggle}
      accessibilityRole="switch"
      checked={silentMode}
      accessibilityLabel={SILENT_MODE_LABEL_NL}
      leadingIcon={<SoundIcon size={PILL_ICON_SIZE.sm} color={theme.textSecondary} />}
    />
  );
};

const MUTED_CHANNELS = {
  speaking: { label: "Spreken uit", action: "Spreken weer aanzetten", Icon: MicOff },
  writing: { label: "Schrijven uit", action: "Schrijven weer aanzetten", Icon: PenOff },
} as const;

interface SessionMutedPillProps {
  channel: keyof typeof MUTED_CHANNELS;
  onUnmute: () => void;
}

/** Shows that a skill is off for this session; a tap turns it back on. */
export const SessionMutedPill: React.FC<SessionMutedPillProps> = ({ channel, onUnmute }) => {
  const theme = useSuryoyeTheme();
  const { label, action, Icon } = MUTED_CHANNELS[channel];
  return (
    <Pill
      label={label}
      tone="elevated"
      bordered
      hitSlop={PILL_ROW_HIT_SLOP}
      haptic
      onPress={onUnmute}
      accessibilityLabel={action}
      leadingIcon={<Icon size={PILL_ICON_SIZE.sm} color={theme.textSecondary} />}
    />
  );
};
