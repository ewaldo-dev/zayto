import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookOpen, X } from "lucide-react-native";
import type {
  ReadingParagraphItem,
  ReadingScriptMode,
} from "../../../core/db/repositories";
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
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  const showLatin = scriptMode === "both" || scriptMode === "latin";
  const showSerto = scriptMode === "both" || scriptMode === "serto";

  // Show highlighted paragraph first when specified, followed by full story order
  const orderedIndices = paragraphs.map((_, idx) => idx);
  if (
    highlightedIndex !== null &&
    highlightedIndex >= 0 &&
    highlightedIndex < paragraphs.length
  ) {
    orderedIndices.splice(orderedIndices.indexOf(highlightedIndex), 1);
    orderedIndices.unshift(highlightedIndex);
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Sluit verhaal" />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom + 16, 24),
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerLeft}>
              <BookOpen size={16} color={theme.primary} />
              <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                {storyTitleNl}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Sluiten">
              <X size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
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
                      { color: isHighlighted ? theme.primary : theme.textMuted },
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
                    <Text style={[styles.paraLat, { color: theme.textPrimary }]}>
                      {para.latin}
                    </Text>
                  )}
                  {Boolean(para.nl) && (
                    <Text style={[styles.paraNl, { color: theme.textSecondary }]}>{para.nl}</Text>
                  )}
                </View>
              );
            })}
          </ScrollView>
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
    maxHeight: "78%",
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
    gap: 10,
  },
  headerLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, flex: 1 },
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
