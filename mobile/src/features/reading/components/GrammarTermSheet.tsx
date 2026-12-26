import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BookMarked } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { getGrammarTermDefinition } from "../model/grammarTermGlossary";

interface GrammarTermSheetProps {
  termKey: string | null;
  onClose: () => void;
}

/**
 * Compact bottom sheet explaining Surayt linguistic terminology in plain Dutch
 * so self-learners are never blocked by academic grammar jargon in Section B.
 */
export const GrammarTermSheet: React.FC<GrammarTermSheetProps> = ({ termKey, onClose }) => {
  const theme = useSuryoyeTheme();
  const def = termKey ? getGrammarTermDefinition(termKey) : null;

  if (!def) return null;

  return (
    <BottomSheet
      visible
      onClose={onClose}
      scrollable
      tone="canvas"
      showHandle={false}
      contentPaddingHorizontal={0}
      contentPaddingTop={0}
      minBottomPadding={26}
      backdropAccessibilityLabel="Sluit uitleg"
      header={
        <SheetHeader
          title={`${def.labelNl} (${def.suraytLat})`}
          icon={<BookMarked size={16} color={theme.primaryText} />}
          closeVariant="plain"
          bordered
          onClose={onClose}
        />
      }
    >
      <View style={styles.body}>
        <Text style={[styles.sertoTerm, { color: theme.primaryText }]}>
          {padSertoText(def.suraytSerto)}
        </Text>
        <Text style={[styles.explanation, { color: theme.textPrimary }]}>{def.explanationNl}</Text>
        <View
          style={[
            styles.exampleBox,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.exampleLabel, { color: theme.primaryText }]}>Voorbeeld</Text>
          <Text style={[styles.exampleText, { color: theme.textSecondary }]}>{def.exampleNl}</Text>
        </View>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  body: { padding: 16, gap: 10 },
  sertoTerm: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 36,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  explanation: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 21 },
  exampleBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  exampleLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  exampleText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
});
