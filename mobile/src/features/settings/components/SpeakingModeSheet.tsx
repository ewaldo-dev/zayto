import React from "react";
import { Mic, MicOff } from "lucide-react-native";
import {
  NoticeBox,
  OpenSettingsButton,
  OptionSheet,
  OptionSheetSection,
  SheetOptionRow,
} from "@suryoye-ui";
import { SPEAKING_SETTINGS_TITLE_NL } from "../../../core/config/learningPreferencesCopy";
import {
  buildSpeakingModeOptions,
  SPEAKING_PRIVACY_HINT_NL,
} from "../../../core/config/speakingModeOptions";
import type { ScriptSpeakingMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";

interface SpeakingModeSheetProps {
  visible: boolean;
  speakingMode: ScriptSpeakingMode;
  isWeb: boolean;
  micDenied: boolean;
  canAskAgain: boolean;
  micRequesting: boolean;
  onSelectSpeakingMode: (mode: ScriptSpeakingMode) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

/**
 * Global bottom sheet for configuring speaking practice mode across
 * Part 1 script lessons and Part 2+ word lessons, with OS microphone recovery.
 */
export const SpeakingModeSheet: React.FC<SpeakingModeSheetProps> = ({
  visible,
  speakingMode,
  isWeb,
  micDenied,
  canAskAgain,
  micRequesting,
  onSelectSpeakingMode,
  onOpenSettings,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const options = buildSpeakingModeOptions();

  return (
    <OptionSheet
      visible={visible}
      title={SPEAKING_SETTINGS_TITLE_NL}
      hint={SPEAKING_PRIVACY_HINT_NL}
      onClose={onClose}
    >
      <OptionSheetSection>
        {options.map((opt) => {
          const isSelected = speakingMode === opt.mode;
          const Icon = opt.mode === "silent" ? MicOff : Mic;
          return (
            <SheetOptionRow
              key={opt.mode}
              icon={<Icon size={16} color={isSelected ? theme.primaryText : theme.textSecondary} />}
              title={opt.titleNl}
              subtitle={opt.subtitleNl}
              selected={isSelected}
              disabled={micRequesting}
              accessibilityRole="radio"
              onPress={() => {
                if (micRequesting) return;
                onSelectSpeakingMode(opt.mode);
              }}
            />
          );
        })}
      </OptionSheetSection>

      {!isWeb && micDenied ? (
        <NoticeBox
          tone={!canAskAgain ? "warning" : "neutral"}
          action={!canAskAgain ? <OpenSettingsButton onPress={onOpenSettings} /> : undefined}
        >
          {!canAskAgain
            ? "Microfoontoegang staat uit in je toestelinstellingen."
            : "Microfoontoegang is nog niet verleend. Tik nogmaals op een spreekstand om de vraag opnieuw te openen."}
        </NoticeBox>
      ) : null}
    </OptionSheet>
  );
};
