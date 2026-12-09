import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, MoveLeft } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { LetterJoiningFormCard, LetterJoiningModel } from "../model/alphabetHubModel";

interface InteractiveJoiningPickerProps {
  model: LetterJoiningModel;
  selectedIndex?: number;
  visitedIndices?: readonly number[];
  onSelectIndex?: (index: number) => void;
}

const SHORT_TAB_LABEL: Record<string, string> = {
  initial: "Begin",
  medial: "Midden",
  final: "Einde",
  isolated_initial: "Begin",
  medial_final: "Einde",
};

/**
 * Returns only the connected/positional forms (omitting standalone "Los", which is
 * already displayed in the hero tile above) in learning order: Begin -> Midden -> Einde.
 */
export function getInteractiveJoiningCards(model: LetterJoiningModel): LetterJoiningFormCard[] {
  const nonIsolated = model.cards.filter((c) => c.key !== "isolated");
  return nonIsolated.length > 0 ? nonIsolated : model.cards;
}

/**
 * Computes RTL position indicator segments under the unbroken black Serto context word
 * so beginners can immediately spot which part of the word is the target letter without
 * breaking HarfBuzz cursive shaping.
 */
function getPositionIndicatorBars(card: LetterJoiningFormCard): boolean[] {
  // Visual left-to-right array matching RTL reading order (rightmost = start of word)
  switch (card.key) {
    case "initial":
    case "isolated_initial":
      return [false, true];
    case "medial":
      return [false, true, false];
    case "final":
      return [true, false];
    case "medial_final":
      return [false, true, false];
    default:
      return [true];
  }
}

/**
 * Single-viewport interactive RTL joining-form explorer for Lesson 4.
 * - Renders tabs right-to-left (Begin on the right, Einde on the left) matching MoveLeft.
 * - Shows a compact red mini-glyph + visited checkmark inside each tab pill for
 *   simultaneous side-by-side comparison.
 * - Keeps every Serto context word as one unbroken HarfBuzz <Text> run with position
 *   indicator bars underneath.
 */
export const InteractiveJoiningPicker: React.FC<InteractiveJoiningPickerProps> = ({
  model,
  selectedIndex,
  visitedIndices,
  onSelectIndex,
}) => {
  const theme = useSuryoyeTheme();
  const [internalIndex, setInternalIndex] = useState(0);
  const [internalVisited, setInternalVisited] = useState<number[]>([0]);

  const cards = getInteractiveJoiningCards(model);
  const currentIdx = Math.min(
    selectedIndex !== undefined ? selectedIndex : internalIndex,
    Math.max(0, cards.length - 1)
  );
  const visitedSet = new Set(visitedIndices ?? internalVisited);
  visitedSet.add(currentIdx);

  const activeCard = cards[currentIdx];
  if (!activeCard) return null;

  const showContext = activeCard.contextSerto !== activeCard.glyphSerto;
  const positionBars = getPositionIndicatorBars(activeCard);

  const handleSelect = (idx: number) => {
    Haptics.selectionAsync();
    if (onSelectIndex) {
      onSelectIndex(idx);
      return;
    }
    setInternalIndex(idx);
    setInternalVisited((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <Text style={[styles.heading, { color: theme.textMuted }]}>VERBINDINGSVORMEN</Text>
        <View style={[styles.rtlPill, { backgroundColor: theme.primarySoft }]}>
          <MoveLeft size={12} color={theme.primary} strokeWidth={2.2} />
          <Text style={[styles.rtlText, { color: theme.primary }]}>Rechts naar links</Text>
        </View>
      </View>

      {/* RTL tab order: Begin on the right, Midden in the middle, Einde on the left */}
      <View
        style={[styles.tabTrack, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        {cards.map((card, idx) => {
          const isSelected = idx === currentIdx;
          const isVisited = visitedSet.has(idx);
          const label = SHORT_TAB_LABEL[card.key] ?? card.labelNl;
          return (
            <Pressable
              key={card.key}
              onPress={() => handleSelect(idx)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.tabBtn,
                isSelected && [
                  styles.tabBtnActive,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.primary },
                ],
              ]}
            >
              <View style={styles.tabTopMeta}>
                <Text
                  style={[
                    styles.tabLabel,
                    { color: isSelected ? theme.primary : theme.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
                {isVisited && !isSelected && (
                  <Check size={11} color={theme.olive} strokeWidth={2.6} />
                )}
              </View>
              <Text
                style={[
                  styles.tabMiniGlyph,
                  { color: isSelected ? theme.primary : theme.textPrimary },
                ]}
              >
                {padSertoText(card.glyphSerto)}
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
                <View style={styles.posBarsRow}>
                  {positionBars.map((isTarget, barIdx) => (
                    <View
                      key={barIdx}
                      style={[
                        styles.posBar,
                        {
                          backgroundColor: isTarget ? theme.primary : theme.border,
                        },
                      ]}
                    />
                  ))}
                </View>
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
    flexDirection: "row-reverse",
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  tabBtnActive: { elevation: 1 },
  tabTopMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  tabLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  tabMiniGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 32,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  stageCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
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
  divider: { width: 1, height: 48 },
  formGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 34,
    lineHeight: 50,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  contextGlyph: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 28,
    lineHeight: 42,
    paddingHorizontal: 8,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "center",
  },
  posBarsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  posBar: {
    width: 14,
    height: 3,
    borderRadius: 2,
  },
  caption: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
  },
});
