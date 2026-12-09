import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MoveLeft } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { LetterJoiningModel } from "../model/alphabetHubModel";

interface InteractiveJoiningPickerProps {
  model: LetterJoiningModel;
}

const SHORT_TAB_LABEL: Record<string, string> = {
  isolated: "Los",
  initial: "Begin",
  medial: "Midden",
  final: "Einde",
  isolated_initial: "Los / Begin",
  medial_final: "Midden / Einde",
};

/**
 * Compact single-viewport interactive joining-form explorer for Lesson 4.
 * Lets learners tap through positions (Los / Begin / Midden / Einde) on one
 * calm card without scrolling, keeping every Serto context word as one unbroken
 * HarfBuzz <Text> run.
 */
export const InteractiveJoiningPicker: React.FC<InteractiveJoiningPickerProps> = ({ model }) => {
  const theme = useSuryoyeTheme();
  const [selectedIndex, setSelectedIndex] = useState(0);

  const safeIndex = Math.min(selectedIndex, Math.max(0, model.cards.length - 1));
  const activeCard = model.cards[safeIndex];
  if (!activeCard) return null;

  const showContext = activeCard.contextSerto !== activeCard.glyphSerto;

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <Text style={[styles.heading, { color: theme.textMuted }]}>VERBINDINGSVORMEN</Text>
        <View style={[styles.rtlPill, { backgroundColor: theme.primarySoft }]}>
          <MoveLeft size={12} color={theme.primary} strokeWidth={2.2} />
          <Text style={[styles.rtlText, { color: theme.primary }]}>Rechts naar links</Text>
        </View>
      </View>

      <View
        style={[styles.tabTrack, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        {model.cards.map((card, idx) => {
          const isSelected = idx === safeIndex;
          const label = SHORT_TAB_LABEL[card.key] ?? card.labelNl;
          return (
            <Pressable
              key={card.key}
              onPress={() => {
                Haptics.selectionAsync();
                setSelectedIndex(idx);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.tabBtn,
                isSelected && [
                  styles.tabBtnActive,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ],
              ]}
            >
              <Text
                style={[
                  styles.tabLabel,
                  { color: isSelected ? theme.primary : theme.textSecondary },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View
        style={[
          styles.stageCard,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
        ]}
      >
        <View style={styles.glyphRow}>
          <View style={styles.glyphCol}>
            <Text style={[styles.colLabel, { color: theme.textMuted }]}>VORM</Text>
            <Text style={[styles.formGlyph, { color: theme.primary }]}>
              {padSertoText(activeCard.glyphSerto)}
            </Text>
          </View>

          {showContext && (
            <>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.glyphCol}>
                <Text style={[styles.colLabel, { color: theme.textMuted }]}>IN WOORD</Text>
                <Text style={[styles.contextGlyph, { color: theme.textPrimary }]}>
                  {padSertoText(activeCard.contextSerto)}
                </Text>
              </View>
            </>
          )}
        </View>

        <Text style={[styles.caption, { color: theme.textSecondary }]}>
          {activeCard.contextCaptionNl}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { width: "100%" },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  heading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.9,
  },
  rtlPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rtlText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  tabTrack: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 3,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  tabBtnActive: { elevation: 1 },
  tabLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  stageCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  glyphRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    gap: 14,
  },
  glyphCol: { flex: 1, alignItems: "center" },
  colLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 9,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  divider: { width: 1, height: 42 },
  formGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 36,
    lineHeight: 54,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  contextGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 44,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  caption: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 6,
  },
});
