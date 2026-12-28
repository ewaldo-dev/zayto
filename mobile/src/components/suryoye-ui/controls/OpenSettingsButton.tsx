import { StyleSheet } from "react-native";
import { Settings } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { SuryoyeButton } from "./SuryoyeButton";

export interface OpenSettingsButtonProps {
  onPress: () => void;
}

/** Shared "Open instellingen" button shown when the OS blocks further microphone prompts. */
export function OpenSettingsButton({ onPress }: OpenSettingsButtonProps) {
  const theme = useSuryoyeTheme();
  return (
    <SuryoyeButton
      label="Open instellingen"
      variant="secondary"
      size="sm"
      haptic="selection"
      icon={<Settings size={15} color={theme.textPrimary} />}
      onPress={onPress}
      accessibilityLabel="Open instellingen van dit toestel"
      style={styles.button}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: "center",
  },
});
