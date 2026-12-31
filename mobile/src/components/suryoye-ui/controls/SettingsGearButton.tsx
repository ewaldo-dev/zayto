import { StyleSheet } from "react-native";
import { Settings } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { PressableScale } from "./PressableScale";

export interface SettingsGearButtonProps {
  /** The caller owns the haptic and the navigation. */
  onPress: () => void;
}

/** Round gear in the top right corner of the tab screens, identical on every one of them. */
export function SettingsGearButton({ onPress }: SettingsGearButtonProps) {
  const theme = useSuryoyeTheme();

  return (
    <PressableScale
      onPress={onPress}
      activeScale={0.94}
      accessibilityRole="button"
      accessibilityLabel="Instellingen"
      style={[styles.button, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Settings size={22} color={theme.textSecondary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 22,
  },
});
