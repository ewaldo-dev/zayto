import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Languages,
  RotateCcw,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  ExerciseQuestionStatus,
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
 * Interactive Qëryono comprehension and grammar exercises screen featuring
 * Dutch question translations, inline story paragraph hints, revealable model
 * answers, and persistent SQLite self-assessment ("Begrepen" / "Nog oefenen").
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

  const [progressMap, setProgressMap] = useState<Record<string, ExerciseQuestionStatus>>(() =>
    id ? studyContentRepository.getExerciseProgress(id) : {}
  );
  const [showAllQuestionNl, setShowAllQuestionNl] = useState(true);
  const [revealedNl, setRevealedNl] = useState<Record<string, boolean>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});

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

  const { totalQuestions, understoodCount } = useMemo(() => {
    if (!story) return { totalQuestions: 0, understoodCount: 0 };
    let total = 0;
    let understood = 0;
    for (const ex of story.exercises) {
      if (ex.layout === "table") continue;
      ex.items.forEach((row, rIdx) => {
        if (!row.questionNl && !row.answerNl && row.cells.length === 0) return;
        const qKey = `${ex.id}_${rIdx}`;
        if (row.questionNl || row.answerNl) {
          total += 1;
          if (progressMap[qKey] === "understood") {
            understood += 1;
          }
        }
      });
    }
    return { totalQuestions: total, understoodCount: understood };
  }, [story, progressMap]);

  const handleSetStatus = (qKey: string, nextStatus: ExerciseQuestionStatus) => {
    if (!story) return;
    const current = progressMap[qKey];
    const resolved = current === nextStatus ? null : nextStatus;
    const updated = studyContentRepository.setExerciseQuestionStatus(story.id, qKey, resolved);
    setProgressMap(updated);
    if (resolved === "understood") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.selectionAsync();
    }
  };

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

  const progressPct = totalQuestions > 0 ? Math.round((understoodCount / totalQuestions) * 100) : 0;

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
          style={[
            styles.storyBtn,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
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
        <View
          style={[
            styles.summaryCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.summaryTopRow}>
            <Text style={[styles.summaryTitle, { color: theme.textPrimary }]}>
              Voortgang: {understoodCount} van {totalQuestions} begrepen
            </Text>
            <Text style={[styles.summaryPct, { color: theme.primary }]}>{progressPct}%</Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surface }]}>
            <View
              style={[
                styles.progressFill,
                { backgroundColor: theme.olive, width: `${progressPct}%` },
              ]}
            />
          </View>
          <View style={styles.summaryActions}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setShowAllQuestionNl((prev) => !prev);
              }}
              style={[
                styles.nlToggleBtn,
                {
                  backgroundColor: showAllQuestionNl ? theme.primarySoft : theme.surface,
                  borderColor: showAllQuestionNl ? theme.primary : theme.border,
                },
              ]}
            >
              <Languages
                size={13}
                color={showAllQuestionNl ? theme.primary : theme.textSecondary}
              />
              <Text
                style={[
                  styles.nlToggleText,
                  { color: showAllQuestionNl ? theme.primary : theme.textSecondary },
                ]}
              >
                {showAllQuestionNl ? "Verberg Nederlandse vragen" : "Toon Nederlandse vragen"}
              </Text>
            </Pressable>
          </View>
        </View>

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
                    const status = progressMap[qKey];
                    const isInteractive = Boolean(row.questionNl || row.answerNl);
                    const isNlVisible = showAllQuestionNl || Boolean(revealedNl[qKey]);
                    const isHintVisible = Boolean(revealedHints[qKey]);
                    const isAnswerVisible = Boolean(revealedAnswers[qKey]);
                    const hintPara =
                      typeof row.hintParagraphIndex === "number"
                        ? story.paragraphs[row.hintParagraphIndex]
                        : undefined;

                    return (
                      <View
                        key={qKey}
                        style={[
                          styles.questionCard,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor:
                              status === "understood"
                                ? theme.olive
                                : status === "practice"
                                  ? theme.primary
                                  : theme.border,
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

                          {Boolean(row.questionNl) && isNlVisible && (
                            <Text style={[styles.qNl, { color: theme.textSecondary }]}>
                              {row.questionNl}
                            </Text>
                          )}
                        </View>

                        {isInteractive && (
                          <View style={styles.actionRow}>
                            {Boolean(row.questionNl) && !showAllQuestionNl && (
                              <Pressable
                                onPress={() => {
                                  Haptics.selectionAsync();
                                  setRevealedNl((prev) => ({ ...prev, [qKey]: !prev[qKey] }));
                                }}
                                style={[
                                  styles.actionChip,
                                  { backgroundColor: theme.surface, borderColor: theme.border },
                                ]}
                              >
                                <Languages size={12} color={theme.textSecondary} />
                                <Text style={[styles.actionChipText, { color: theme.textSecondary }]}>
                                  {isNlVisible ? "Verberg NL" : "Vraag in NL"}
                                </Text>
                              </Pressable>
                            )}

                            {Boolean(hintPara) && (
                              <Pressable
                                onPress={() => {
                                  Haptics.selectionAsync();
                                  setRevealedHints((prev) => ({ ...prev, [qKey]: !prev[qKey] }));
                                }}
                                style={[
                                  styles.actionChip,
                                  {
                                    backgroundColor: isHintVisible
                                      ? theme.primarySoft
                                      : theme.surface,
                                    borderColor: isHintVisible ? theme.primary : theme.border,
                                  },
                                ]}
                              >
                                <HelpCircle
                                  size={12}
                                  color={isHintVisible ? theme.primary : theme.textSecondary}
                                />
                                <Text
                                  style={[
                                    styles.actionChipText,
                                    { color: isHintVisible ? theme.primary : theme.textSecondary },
                                  ]}
                                >
                                  Hint (deel {(row.hintParagraphIndex ?? 0) + 1})
                                </Text>
                              </Pressable>
                            )}

                            {Boolean(row.answerNl) && (
                              <Pressable
                                onPress={() => {
                                  Haptics.selectionAsync();
                                  setRevealedAnswers((prev) => ({
                                    ...prev,
                                    [qKey]: !prev[qKey],
                                  }));
                                }}
                                style={[
                                  styles.actionChip,
                                  {
                                    backgroundColor: isAnswerVisible
                                      ? theme.primarySoft
                                      : theme.surface,
                                    borderColor: isAnswerVisible ? theme.primary : theme.border,
                                  },
                                ]}
                              >
                                {isAnswerVisible ? (
                                  <EyeOff size={12} color={theme.primary} />
                                ) : (
                                  <Eye size={12} color={theme.textSecondary} />
                                )}
                                <Text
                                  style={[
                                    styles.actionChipText,
                                    {
                                      color: isAnswerVisible ? theme.primary : theme.textSecondary,
                                    },
                                  ]}
                                >
                                  {isAnswerVisible ? "Verberg antwoord" : "Toon antwoord"}
                                </Text>
                              </Pressable>
                            )}
                          </View>
                        )}

                        {isHintVisible && hintPara && (
                          <View
                            style={[
                              styles.hintBox,
                              { backgroundColor: theme.surface, borderLeftColor: theme.primary },
                            ]}
                          >
                            <Text style={[styles.boxLabel, { color: theme.primary }]}>
                              Uit deel {(row.hintParagraphIndex ?? 0) + 1} van het verhaal
                            </Text>
                            <Text style={[styles.boxText, { color: theme.textSecondary }]}>
                              {hintPara.nl || hintPara.latin}
                            </Text>
                          </View>
                        )}

                        {isAnswerVisible && Boolean(row.answerNl) && (
                          <View
                            style={[
                              styles.answerBox,
                              { backgroundColor: theme.oliveSoft, borderColor: theme.olive },
                            ]}
                          >
                            <Text style={[styles.boxLabel, { color: theme.olive }]}>
                              Modelantwoord
                            </Text>
                            <Text style={[styles.boxText, { color: theme.textPrimary }]}>
                              {row.answerNl}
                            </Text>
                          </View>
                        )}

                        {isInteractive && (
                          <View style={[styles.evalRow, { borderTopColor: theme.border }]}>
                            <Pressable
                              onPress={() => handleSetStatus(qKey, "understood")}
                              style={[
                                styles.evalBtn,
                                {
                                  backgroundColor:
                                    status === "understood" ? theme.oliveSoft : theme.surface,
                                  borderColor:
                                    status === "understood" ? theme.olive : theme.border,
                                },
                              ]}
                            >
                              <CheckCircle2
                                size={14}
                                color={status === "understood" ? theme.olive : theme.textMuted}
                              />
                              <Text
                                style={[
                                  styles.evalText,
                                  {
                                    color:
                                      status === "understood" ? theme.olive : theme.textSecondary,
                                  },
                                ]}
                              >
                                Begrepen
                              </Text>
                            </Pressable>

                            <Pressable
                              onPress={() => handleSetStatus(qKey, "practice")}
                              style={[
                                styles.evalBtn,
                                {
                                  backgroundColor:
                                    status === "practice" ? theme.primarySoft : theme.surface,
                                  borderColor:
                                    status === "practice" ? theme.primary : theme.border,
                                },
                              ]}
                            >
                              <RotateCcw
                                size={14}
                                color={status === "practice" ? theme.primary : theme.textMuted}
                              />
                              <Text
                                style={[
                                  styles.evalText,
                                  {
                                    color:
                                      status === "practice" ? theme.primary : theme.textSecondary,
                                  },
                                ]}
                              >
                                Nog oefenen
                              </Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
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
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  headerMeta: { flex: 1, minWidth: 0 },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, marginTop: 1 },
  storyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  storyBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  scrollContent: { padding: 16, gap: 18 },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
  summaryPct: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  summaryActions: { flexDirection: "row" },
  nlToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  nlToggleText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  groupBlock: { gap: 10 },
  groupTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  tableWrap: { marginTop: 2 },
  questionList: { gap: 10 },
  questionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  questionBody: { gap: 4 },
  qLatin: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, lineHeight: 20 },
  qSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 21,
    lineHeight: 35,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  qNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13.5, lineHeight: 20, marginTop: 2 },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  actionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  hintBox: {
    borderRadius: 10,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 3,
  },
  answerBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 3,
  },
  boxLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  boxText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 19 },
  evalRow: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  evalBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
  },
  evalText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  backPill: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  backPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13, color: "#FFFFFF" },
});
