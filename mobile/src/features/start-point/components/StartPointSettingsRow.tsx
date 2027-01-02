import { Keyboard } from "react-native";
import { Signpost } from "lucide-react-native";
import { SettingsActionRow } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { useStartPointChoice } from "../hooks/useStartPointChoice";
import { describeStartPoint, START_POINT_SAVE_ERROR_NL } from "../model/startPointOptions";
import { StartPointSheet } from "./StartPointSheet";

interface StartPointSettingsRowProps {
  onStartPointChanged?: () => void;
}

/** Settings row with its sheet for the start point on the learning path. */
export function StartPointSettingsRow({ onStartPointChanged }: StartPointSettingsRowProps) {
  const theme = useSuryoyeTheme();
  const choice = useStartPointChoice(onStartPointChanged);

  return (
    <>
      <SettingsActionRow
        icon={<Signpost size={19} color={theme.textSecondary} />}
        label="Startpunt"
        sublabel={describeStartPoint(choice.startPoint).settingsNl}
        alert={choice.saveFailed ? START_POINT_SAVE_ERROR_NL : undefined}
        onPress={() => {
          Keyboard.dismiss();
          choice.openSheet();
        }}
      />
      <StartPointSheet
        visible={choice.isSheetOpen}
        startPoint={choice.startPoint}
        onSelect={choice.choose}
        onClose={choice.closeSheet}
      />
    </>
  );
}
