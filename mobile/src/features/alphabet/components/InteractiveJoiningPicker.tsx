import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Check, MoveLeft } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { LetterJoiningFormCard, LetterJoiningModel } from "../model/alphabetHubModel";

interface InteractiveJoiningPickerProps {
  model: LetterJoiningModel;
  selectedIndex?: number;
  visitedIndices?: readonly number[];
  onSelectIndex?: (index: number) => void;
}

/**
 * Returns all joining states in logical RTL learning order
 * (Los -> Begin -> Midden -> Einde for dual-joining; Los / Begin -> Midden / Einde for right-only).
 */
export function getInteractiveJoiningCards(model: LetterJoiningModel): LetterJoiningFormCard[] {
  return model.cards;
}

/**
 * Compact RTL pill strip for Lesson 4 that drives the central JoiningHeroPodium.
 * - Renders tabs right-to-left (Los / Begin on the right, Einde on the left) matching MoveLeft.
 * - Shows a visited checkmark and soft progress count without duplicating the active glyph stage.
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

  const visitedCount = Math.min(visitedSet.size, cards.length);

  const handleSelect = (idx: number) => {
    triggerSelectionHaptic();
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
        <View style={styles.headingGroup}>
          <Text style={[styles.heading, { color: theme.textMuted }]}>VERBINDINGSVORMEN</Text>
          <Text style={[styles.progressMeta, { color: theme.textMuted }]}>
            ({visitedCount}/{cards.length})
          </Text>
        </View>
        <View style={[styles.rtlPill, { backgroundColor: theme.primarySoft }]}>
          <MoveLeft size={12} color={theme.primaryText} strokeWidth={2.2} />
          <Text style={[styles.rtlText, { color: theme.primaryText }]}>Rechts naar links</Text>
        </View>
      </View>

      {/* RTL tab order: Los on the right, Einde on the left */}
      <View
        style={[styles.tabTrack, { backgroundColor: theme.surface, borderColor: theme.border }]}
        accessibilityRole="tablist"
      >
        {cards.map((card, idx) => {
          const isSelected = idx === currentIdx;
          const isVisited = visitedSet.has(idx);
          return (
            <Pressable
              key={card.key}
              onPress={() => handleSelect(idx)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${card.stageBadgeNl}: ${card.contextCaptionNl}`}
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
                    { color: isSelected ? theme.primaryText : theme.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {card.shortLabelNl}
                </Text>
                {isVisited && !isSelected && (
                  <Check size={11} color={theme.oliveText} strokeWidth={2.6} />
                )}
              </View>
              <Text
                style={[
                  styles.tabMiniGlyph,
                  { color: isSelected ? theme.primaryText : theme.textPrimary },
                ]}
              >
                {padSertoText(card.glyphSerto)}
              </Text>
            </Pressable>
          );
        })}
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
    gap: 8,
  },
  headingGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  heading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.9,
  },
  progressMeta: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 10,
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
  },
  tabBtn: {
    flex: 1,
    minHeight: 54,
    paddingVertical: 6,
    paddingHorizontal: 4,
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
    gap: 3,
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
});
