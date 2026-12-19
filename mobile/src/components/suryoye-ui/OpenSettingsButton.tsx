import { Pressable, StyleSheet, Text } from "react-native";
import { Settings } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { SuryoyeTheme } from "../../theme/colors";
import { SURAYT_FONTS } from "../../theme/typography";

interface OpenSettingsButtonProps {
  theme: SuryoyeTheme;
  onPress: () => void;
  backgroundColor?: string;
}

/** Shared "Open instellingen" button shown when the OS blocks further microphone prompts. */
export function OpenSettingsButton({ theme, onPress, backgroundColor }: OpenSettingsButtonProps) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel="Open instellingen van dit toestel"
      style={({ pressed }) => [
        styles.button,
        {
          borderColor: theme.border,
          backgroundColor: backgroundColor ?? theme.surface,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Settings size={15} color={theme.textPrimary} />
      <Text style={[styles.text, { color: theme.textPrimary }]}>Open instellingen</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 12,
  },
  text: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});
