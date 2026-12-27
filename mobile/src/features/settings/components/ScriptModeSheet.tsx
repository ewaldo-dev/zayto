import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { SheetOptionRow } from "../../../components/suryoye-ui/SheetRows";
import {
  buildScriptDisplayModeOptions,
  SCRIPT_MODE_SCOPE_HINT_NL,
} from "../../../core/config/scriptDisplayModeOptions";
import type { ScriptDisplayMode } from "../../../core/preferences/userPreferencesModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface ScriptModeSheetProps {
  visible: boolean;
  scriptMode: ScriptDisplayMode;
  onSelectScriptMode: (mode: ScriptDisplayMode) => void;
  onClose: () => void;
}

/**
 * Global bottom sheet for configuring the script display mode across lessons and cards.
 */
export const ScriptModeSheet: React.FC<ScriptModeSheetProps> = ({
  visible,
  scriptMode,
  onSelectScriptMode,
  onClose,
}) => {
  const theme = useSuryoyeTheme();
  const options = buildScriptDisplayModeOptions();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrollable
      maxWidth={540}
      contentPaddingHorizontal={20}
      minBottomPadding={28}
      header={<SheetHeader title="Schrift in lessen" closeVariant="plain" onClose={onClose} />}
    >
      <View style={styles.content}>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          {SCRIPT_MODE_SCOPE_HINT_NL}
        </Text>

        <View style={styles.optionGroup}>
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
        </View>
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
});
