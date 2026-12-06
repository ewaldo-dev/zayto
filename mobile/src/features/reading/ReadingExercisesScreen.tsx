import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, BookOpen, CheckCircle2, Circle } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  LessonExerciseItem,
  ReadingTextItem,
  StudyTableCell,
  studyContentRepository,
} from "../../core/db/repositories";
import { useSuryoyeTheme } from "../../theme/colors";
import { containsSyriacScript, padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { StudyTableCard } from "../study-notes/components/StudyTableCard";

interface ExerciseSectionGroup {
  key: string;
  titleNl: string;
  exercises: LessonExerciseItem[];
}

function toStudyTable(ex: LessonExerciseItem): StudyTableCell[][] {
  return ex.items.map((row, rIdx) =>
    row.cells.map((cellText) => ({
      text: cellText,
      audios: [],
      isHeader: rIdx === 0 && !containsSyriacScript(cellText),
    }))
  );
}

/**
 * Dedicated full-page Qëryono comprehension and grammar exercises screen (C1 + C2).
 * Groups exercises by Dutch section headers (A/B/C), renders multi-column grammar
 * drills as real StudyTableCards, and provides per-question self-check toggles.
 */
export default function ReadingExercisesScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const story = useMemo<ReadingTextItem | null>(
    () => (id ? studyContentRepository.getReadingTextById(id) : null),
    [id]
  );

  const [checkedKeys, setCheckedKeys] = useState<Record<string, boolean>>({});

  const groups = useMemo<ExerciseSectionGroup[]>(() => {
    if (!story) return [];
    const out: ExerciseSectionGroup[] = [];
    for (const ex of story.exercises) {
      const key = ex.sectionKey || "general";
      const titleNl = ex.sectionTitleNl || "Begripsoefeningen";
      let bucket = out.find((g) => g.key === key);
      if (!bucket) {
        bucket = { key, titleNl, exercises: [] };
        out.push(bucket);
      }
      bucket.exercises.push(ex);
    }
    return out;
  }, [story]);

  if (!story) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top"]}
      >
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
            Oefeningen niet gevonden.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backPill, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.backPillText}>Terug</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Terug">
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>
        <View style={styles.headerMeta}>
          <Text style={[styles.kicker, { color: theme.primary }]}>
            OEFENINGEN ({story.sourceSection})
          </Text>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
            {story.titleNl || story.titleSuraytLat}
          </Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          style={[styles.storyBtn, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }]}
        >
          <BookOpen size={13} color={theme.primary} />
          <Text style={[styles.storyBtnText, { color: theme.textPrimary }]}>Verhaal</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 42) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.introText, { color: theme.textSecondary }]}>
          Gebruik deze vragen om je begrip van het verhaal te toetsen. Tik op een vraagkaart om deze
          af te vinken als begrepen.
        </Text>

        {groups.map((group) => (
          <View key={group.key} style={styles.groupBlock}>
            <Text style={[styles.groupTitle, { color: theme.primary }]}>{group.titleNl}</Text>
            {group.exercises.map((ex) => {
              if (ex.layout === "table") {
                return (
                  <View key={ex.id} style={styles.tableWrap}>
                    <StudyTableCard
                      table={toStudyTable(ex)}
                      tableKey={ex.id}
                      variant="card"
                    />
                  </View>
                );
              }

              return (
                <View key={ex.id} style={styles.questionList}>
                  {ex.items.map((row, rIdx) => {
                    const qKey = `${ex.id}_${rIdx}`;
                    const checked = Boolean(checkedKeys[qKey]);
                    return (
                      <Pressable
                        key={qKey}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setCheckedKeys((prev) => ({ ...prev, [qKey]: !prev[qKey] }));
                        }}
                        style={[
                          styles.questionCard,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: checked ? theme.olive : theme.border,
                          },
                        ]}
                      >
                        <View style={styles.questionBody}>
                          {row.cells.map((cell, cIdx) => {
                            const isSerto = containsSyriacScript(cell);
                            return (
                              <Text
                                key={`${qKey}_c_${cIdx}`}
                                style={[
                                  isSerto ? styles.qSerto : styles.qLatin,
                                  { color: theme.textPrimary },
                                ]}
                              >
                                {isSerto ? padSertoText(cell) : cell}
                              </Text>
                            );
                          })}
                        </View>
                        <View style={styles.checkWrap}>
                          {checked ? (
                            <CheckCircle2 size={18} color={theme.olive} />
                          ) : (
                            <Circle size={18} color={theme.textMuted} />
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerMeta: { flex: 1 },
  kicker: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10, letterSpacing: 0.9 },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, marginTop: 1 },
  storyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  storyBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  scrollContent: { padding: 16, gap: 18 },
  introText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
  groupBlock: { gap: 10 },
  groupTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  tableWrap: { marginVertical: 2 },
  questionList: { gap: 10 },
  questionCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  questionBody: { flex: 1, gap: 6 },
  qLatin: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14, lineHeight: 20 },
  qSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 21,
    lineHeight: 34,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  checkWrap: { paddingTop: 2 },
  emptyWrap: { flex: 1, justifyContent: "center", alignItems: "center", gap: 14, padding: 24 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 15 },
  backPill: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10 },
  backPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, color: "#FFFFFF" },
});
