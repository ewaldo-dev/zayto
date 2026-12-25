import { StyleSheet, Text } from "react-native";
import { Settings } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { SuryoyeTheme } from "../../theme/colors";
import { RADII } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";
import { PressableScale } from "./PressableScale";

interface OpenSettingsButtonProps {
  theme: SuryoyeTheme;
  onPress: () => void;
  backgroundColor?: string;
}

/** Shared "Open instellingen" button shown when the OS blocks further microphone prompts. */
export function OpenSettingsButton({ theme, onPress, backgroundColor }: OpenSettingsButtonProps) {
  return (
    <PressableScale
      onPress={() => {
        triggerSelectionHaptic();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel="Open instellingen van dit toestel"
      style={[
        styles.button,
        {
          borderColor: theme.borderStrong,
          backgroundColor: backgroundColor ?? theme.surfaceElevated,
        },
      ]}
    >
      <Settings size={15} color={theme.textPrimary} />
      <Text style={[styles.text, { color: theme.textPrimary }]}>Open instellingen</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    gap: 6,
    minHeight: 48,
    borderRadius: RADII.inner,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginTop: 12,
  },
  text: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    flexShrink: 1,
  },
});
