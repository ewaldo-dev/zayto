import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BookOpen, BookText, ChevronRight } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { ReadingTextItem } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

interface LearnPathCurriculumTailProps {
  readings: ReadingTextItem[];
  completedReadingIds: Set<string>;
  surcofoCount: number;
  onOpenReading?: (readingId: string) => void;
  onOpenAllReadings: () => void;
  onOpenSurcofo: () => void;
}

/**
 * Renders compact Part 3 (Qëryono stories, B1+) and Part 4 (Surcofo grammar reference)
 * milestone cards at the bottom of the Learning Path, pointing to the single canonical
 * lists inside Naslag without duplicating the full 10-story list.
 */
export const LearnPathCurriculumTail: React.FC<LearnPathCurriculumTailProps> = ({
  readings,
  completedReadingIds,
  surcofoCount,
  onOpenAllReadings,
  onOpenSurcofo,
}) => {
  const theme = useSuryoyeTheme();
  const readCount = readings.filter((r) => completedReadingIds.has(r.id)).length;

  return (
    <View style={styles.container}>
      {readings.length > 0 && (
        <View style={styles.section}>
          <View style={styles.partHeaderRow}>
            <Text style={[styles.partHeader, { color: theme.primary }]}>
              DEEL 3: VERHALEN (QËRYONO, B1+)
            </Text>
            <Text style={[styles.progressTag, { color: theme.olive }]}>
              {readCount} / {readings.length} gelezen
            </Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onOpenAllReadings();
            }}
            style={({ pressed }) => [
              styles.milestoneCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]}>
              <BookOpen size={20} color={theme.primary} />
            </View>
            <View style={styles.cardMeta}>
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                Qëryono leesteksten in Naslag
              </Text>
              <Text style={[styles.cardSub, { color: theme.textSecondary }]}>
                {readings.length} verhalen met woordverklaringen (Fušoqe) en begripsoefeningen
              </Text>
            </View>
            <ChevronRight size={18} color={theme.textMuted} />
          </Pressable>
        </View>
      )}

      {surcofoCount > 0 && (
        <View style={styles.section}>
          <Text style={[styles.partHeader, { color: theme.primary }]}>
            DEEL 4: GRAMMATICA (SURCOFO, B1-B2)
          </Text>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              onOpenSurcofo();
            }}
            style={({ pressed }) => [
              styles.milestoneCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]}>
              <BookText size={20} color={theme.primary} />
            </View>
            <View style={styles.cardMeta}>
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                Surcofo grammaticagids in Naslag
              </Text>
              <Text style={[styles.cardSub, { color: theme.textSecondary }]}>
                {surcofoCount} onderwerpen voor lidwoorden, werkwoordstammen en tijden
              </Text>
            </View>
            <ChevronRight size={18} color={theme.textMuted} />
          </Pressable>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    gap: 18,
  },
  section: {
    gap: 6,
  },
  partHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  partHeader: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  progressTag: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
  },
  milestoneCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cardMeta: { flex: 1, gap: 2 },
  cardTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  cardSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, lineHeight: 17 },
});
