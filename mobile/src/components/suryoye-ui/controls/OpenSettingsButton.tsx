import { Settings } from "lucide-react-native";
import { SuryoyeButton } from "./SuryoyeButton";

export interface OpenSettingsButtonProps {
  onPress: () => void;
}

/** Shared "Open instellingen" button shown when the OS blocks further permission prompts. */
export function OpenSettingsButton({ onPress }: OpenSettingsButtonProps) {
  return (
    <SuryoyeButton
      label="Open instellingen"
      variant="secondary"
      size="sm"
      haptic="selection"
      icon={Settings}
      onPress={onPress}
      accessibilityLabel="Open instellingen van dit toestel"
    />
  );
}
