import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { BookOpen } from "lucide-react-native";
import { BottomSheet } from "../../../components/suryoye-ui/BottomSheet";
import { SheetHeader } from "../../../components/suryoye-ui/SheetHeader";
import type { ReadingParagraphItem, ReadingScriptMode } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";

interface ExerciseStorySheetProps {
  visible: boolean;
  storyTitleNl: string;
  paragraphs: ReadingParagraphItem[];
  highlightedIndex: number | null;
  scriptMode: ReadingScriptMode;
  onClose: () => void;
}

/**
 * Detached-backdrop Modal bottom sheet allowing learners to inspect the linked
 * story paragraph (and adjacent paragraphs) without navigating away from exercises.
 */
export const ExerciseStorySheet: React.FC<ExerciseStorySheetProps> = ({
  visible,
  storyTitleNl,
  paragraphs,
  highlightedIndex,
  scriptMode,
  onClose,
}) => {
  const theme = useSuryoyeTheme();

  const showLatin = scriptMode === "both" || scriptMode === "latin";
  const showSerto = scriptMode === "both" || scriptMode === "serto";

  // Show highlighted paragraph first when specified, followed by full story order
  const orderedIndices = paragraphs.map((_, idx) => idx);
  if (highlightedIndex !== null && highlightedIndex >= 0 && highlightedIndex < paragraphs.length) {
    orderedIndices.splice(orderedIndices.indexOf(highlightedIndex), 1);
    orderedIndices.unshift(highlightedIndex);
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      tone="canvas"
      maxHeight="78%"
      showHandle={false}
      contentPaddingHorizontal={0}
      contentPaddingTop={0}
      bottomInsetExtra={16}
      backdropAccessibilityLabel="Sluit verhaal"
    >
      <SheetHeader
        title={storyTitleNl}
        icon={<BookOpen size={16} color={theme.primaryText} />}
        closeVariant="plain"
        bordered
        onClose={onClose}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} nestedScrollEnabled>
        {orderedIndices.map((pIdx) => {
          const para = paragraphs[pIdx];
          const isHighlighted = pIdx === highlightedIndex;
          return (
            <View
              key={`sheet_p_${pIdx}`}
              style={[
                styles.paraCard,
                {
                  backgroundColor: isHighlighted ? theme.primarySoft : theme.surfaceElevated,
                  borderColor: isHighlighted ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.paraLabel,
                  { color: isHighlighted ? theme.primaryText : theme.textMuted },
                ]}
              >
                Deel {pIdx + 1}
                {isHighlighted ? " (gekoppelde passage)" : ""}
              </Text>
              {showSerto && Boolean(para.serto) && (
                <Text style={[styles.paraSerto, { color: theme.textPrimary }]}>
                  {padSertoText(para.serto)}
                </Text>
              )}
              {showLatin && Boolean(para.latin) && (
                <Text style={[styles.paraLat, { color: theme.textPrimary }]}>{para.latin}</Text>
              )}
              {Boolean(para.nl) && (
                <Text style={[styles.paraNl, { color: theme.textSecondary }]}>{para.nl}</Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  scrollContent: { padding: 16, gap: 12 },
  paraCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 6,
  },
  paraLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  paraSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  paraLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5, lineHeight: 20 },
  paraNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
});
