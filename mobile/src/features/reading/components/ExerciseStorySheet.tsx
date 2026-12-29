import React from "react";
import { StyleSheet, Text } from "react-native";
import { BookOpen } from "lucide-react-native";
import { BottomSheet, SectionHeader, SheetHeader, SurfaceCard } from "@suryoye-ui";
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
      scrollable
      scrollHint
      scrollResetKey={`${storyTitleNl}:${highlightedIndex ?? "none"}`}
      tone="canvas"
      maxHeight="78%"
      showHandle={false}
      contentPaddingHorizontal={0}
      contentPaddingTop={0}
      backdropAccessibilityLabel="Sluit verhaal"
      scrollContentContainerStyle={styles.scrollContent}
      header={
        <SheetHeader
          title={storyTitleNl}
          icon={<BookOpen size={16} color={theme.primaryText} />}
          closeVariant="plain"
          bordered
          onClose={onClose}
        />
      }
    >
      {orderedIndices.map((pIdx) => {
        const para = paragraphs[pIdx];
        const isHighlighted = pIdx === highlightedIndex;
        return (
          <SurfaceCard
            key={`sheet_p_${pIdx}`}
            tone="elevated"
            padding="sm"
            style={[
              styles.paraCard,
              isHighlighted && {
                backgroundColor: theme.primarySoft,
                borderColor: theme.primaryIndicator,
              },
            ]}
          >
            <SectionHeader
              variant="kicker"
              title={`Deel ${pIdx + 1}${isHighlighted ? " (gekoppelde passage)" : ""}`}
            />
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
          </SurfaceCard>
        );
      })}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  scrollContent: { padding: 16, gap: 12 },
  paraCard: {
    gap: 6,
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
