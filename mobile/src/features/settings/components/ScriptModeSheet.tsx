import React from "react";
import { OptionSheet, OptionSheetSection } from "../../../components/suryoye-ui/OptionSheet";
import { SheetOptionRow } from "../../../components/suryoye-ui/SheetRows";
import {
  SCRIPT_MODE_SCOPE_HINT_NL,
  SCRIPT_MODE_SETTING_TITLE_NL,
} from "../../../core/config/learningPreferencesCopy";
import { buildScriptDisplayModeOptions } from "../../../core/config/scriptDisplayModeOptions";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";

interface ScriptModeSheetProps {
  visible: boolean;
  scriptMode: ScriptDisplayMode;
  onSelectScriptMode: (mode: ScriptDisplayMode) => void;
  onClose: () => void;
}

/**
 * Global bottom sheet for configuring the script display mode in lessons and reviews.
 */
export const ScriptModeSheet: React.FC<ScriptModeSheetProps> = ({
  visible,
  scriptMode,
  onSelectScriptMode,
  onClose,
}) => {
  const options = buildScriptDisplayModeOptions();

  return (
    <OptionSheet
      visible={visible}
      title={SCRIPT_MODE_SETTING_TITLE_NL}
      hint={SCRIPT_MODE_SCOPE_HINT_NL}
      onClose={onClose}
    >
      <OptionSheetSection>
        {options.map((opt) => (
          <SheetOptionRow
            key={opt.mode}
            title={opt.titleNl}
            subtitle={opt.subtitleNl}
            selected={scriptMode === opt.mode}
            accessibilityRole="radio"
            onPress={() => onSelectScriptMode(opt.mode)}
          />
        ))}
      </OptionSheetSection>
    </OptionSheet>
  );
};
