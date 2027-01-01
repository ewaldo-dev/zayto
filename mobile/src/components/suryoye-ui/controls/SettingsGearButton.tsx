import { Settings } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { IconButton } from "./IconButton";

export interface SettingsGearButtonProps {
  /** Navigation handler; selection haptic is owned by IconButton. */
  onPress: () => void;
}

/** Round settings gear button for tab headers (Start and Voortgang). */
export function SettingsGearButton({ onPress }: SettingsGearButtonProps) {
  const theme = useSuryoyeTheme();

  return (
    <IconButton
      shape="round"
      icon={<Settings size={20} color={theme.textSecondary} />}
      onPress={onPress}
      accessibilityLabel="Instellingen"
    />
  );
}
