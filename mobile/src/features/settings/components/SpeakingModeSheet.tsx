import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Mic, MicOff } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { OpenSettingsButton } from "../../../components/suryoye-ui/OpenSettingsButton";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { SheetOptionRow } from "../../../components/suryoye-ui/SheetRows";
import {
  buildSpeakingModeOptions,
  SPEAKING_PRIVACY_HINT_NL,
} from "../../../core/config/speakingModeOptions";
import type { ScriptSpeakingMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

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
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrollable
      maxWidth={540}
      contentPaddingHorizontal={20}
      minBottomPadding={28}
      header={<SheetHeader title="Meespreken" closeVariant="plain" onClose={onClose} />}
    >
      <View style={styles.content}>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          {SPEAKING_PRIVACY_HINT_NL}
        </Text>

        <View style={styles.optionGroup}>
          {options.map((opt) => {
            const isSelected = speakingMode === opt.mode;
            const Icon = opt.mode === "silent" ? MicOff : Mic;
            return (
              <SheetOptionRow
                key={opt.mode}
                icon={
                  <Icon size={16} color={isSelected ? theme.primaryText : theme.textSecondary} />
                }
                title={opt.titleNl}
                subtitle={opt.subtitleNl}
                selected={isSelected}
                accessibilityRole="radio"
                onPress={() => {
                  if (micRequesting) return;
                  onSelectSpeakingMode(opt.mode);
                }}
              />
            );
          })}
        </View>

        {!isWeb && micDenied ? (
          <View
            style={[
              styles.noticeBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {!canAskAgain ? (
              <>
                <Text style={[styles.noticeText, { color: theme.textPrimary }]}>
                  Microfoontoegang staat uit in je toestelinstellingen.
                </Text>
                <OpenSettingsButton
                  theme={theme}
                  onPress={onOpenSettings}
                  backgroundColor={theme.surfaceElevated}
                />
              </>
            ) : (
              <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
                Microfoontoegang is nog niet verleend. Tik nogmaals op een spreekstand om de vraag
                opnieuw te openen.
              </Text>
            )}
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: 12,
  },
  hint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  optionGroup: {
    gap: 8,
  },
  noticeBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  noticeText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
});
