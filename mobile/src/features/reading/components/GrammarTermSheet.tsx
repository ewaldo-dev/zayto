import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookMarked, X } from "lucide-react-native";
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
  const insets = useSafeAreaInsets();
  const def = termKey ? getGrammarTermDefinition(termKey) : null;

  if (!def) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Sluit uitleg" />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom + 18, 26),
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <BookMarked size={16} color={theme.primaryText} />
              <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>
                {def.labelNl} ({def.suraytLat})
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Sluiten">
              <X size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.body}>
            <Text style={[styles.sertoTerm, { color: theme.primaryText }]}>
              {padSertoText(def.suraytSerto)}
            </Text>
            <Text style={[styles.explanation, { color: theme.textPrimary }]}>
              {def.explanationNl}
            </Text>
            <View
              style={[
                styles.exampleBox,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.exampleLabel, { color: theme.primaryText }]}>Voorbeeld</Text>
              <Text style={[styles.exampleText, { color: theme.textSecondary }]}>
                {def.exampleNl}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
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
