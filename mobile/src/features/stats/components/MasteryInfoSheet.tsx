import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { OptionSheet, SuryoyeButton } from "@suryoye-ui";
import { MASTERY_INFO_FOOTER_NL, MASTERY_STEPS } from "../../../core/progress/masteryLabels";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

const MASTERY_INFO_TITLE_NL = "Wat betekenen deze stappen?";

interface MasteryInfoSheetProps {
  visible: boolean;
  onClose: () => void;
}

const MasteryInfoSheet: React.FC<MasteryInfoSheetProps> = ({ visible, onClose }) => {
  const theme = useSuryoyeTheme();
  return (
    <OptionSheet visible={visible} title={MASTERY_INFO_TITLE_NL} onClose={onClose}>
      {MASTERY_STEPS.map((step) => (
        <View key={step.status} style={styles.step}>
          <Text style={[styles.label, { color: theme.textPrimary }]}>{step.labelNl}</Text>
          <Text style={[styles.explanation, { color: theme.textSecondary }]}>
            {step.explanationNl}
          </Text>
        </View>
      ))}
      <Text style={[styles.explanation, { color: theme.textSecondary }]}>
        {MASTERY_INFO_FOOTER_NL}
      </Text>
    </OptionSheet>
  );
};

/** Row under a mastery legend that opens the explanation of every step. */
export const MasteryInfoRow: React.FC = () => {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <SuryoyeButton
        label={MASTERY_INFO_TITLE_NL}
        variant="ghost"
        size="sm"
        haptic="selection"
        trailingIcon={ChevronRight}
        onPress={() => setVisible(true)}
      />
      <MasteryInfoSheet visible={visible} onClose={() => setVisible(false)} />
    </>
  );
};

const styles = StyleSheet.create({
  step: {
    gap: 2,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    lineHeight: 20,
  },
  explanation: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
});
