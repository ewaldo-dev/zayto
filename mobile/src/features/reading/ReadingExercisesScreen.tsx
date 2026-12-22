import React, { useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, BookOpen } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  ExerciseQuestionStatus,
  ReadingScriptMode,
  ReadingTextItem,
  studyContentRepository,
} from "../../core/db/repositories";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { ExerciseDisplayMode, ExerciseSummaryHeader } from "./components/ExerciseSummaryHeader";
import { ExerciseFocusView } from "./components/ExerciseFocusView";
import { ExerciseStorySheet } from "./components/ExerciseStorySheet";
import { GrammarTermSheet } from "./components/GrammarTermSheet";
import { GroupedGrammarCard } from "./components/GroupedGrammarCard";
import { OpenQuestionCard } from "./components/OpenQuestionCard";
import {
  buildExerciseTabs,
  computeOverallProgress,
  ExerciseFilterMode,
  ExerciseSectionTabKey,
  findResumeTarget,
  flattenTrackableItems,
  hasVisibleRowsUnderFilter,
  isTrackableExerciseRow,
} from "./model/readingExerciseModel";

const SCRIPT_ORDER: ReadingScriptMode[] = ["both", "serto", "latin"];

/**
 * Modular Qëryono exercises orchestrator with 3 section tabs (Begrip, Grammatica,
 * Verdieping), grouped mobile-first grammar cards, honest 100% progress tracking,
 * single-item Focus mode, inline story paragraph sheet, and tappable grammar glossary.
 */
export default function ReadingExercisesScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { id } = useLocalSearchParams<{ id: string }>();

  const story = useMemo<ReadingTextItem | null>(
    () => (id ? studyContentRepository.getReadingTextById(id) : null),
    [id]
  );

  const initialScript = useMemo(
    () => studyContentRepository.getReadingPreferences().scriptMode,
    []
  );

  const [progressMap, setProgressMap] = useState<Record<string, ExerciseQuestionStatus>>(() =>
    id ? studyContentRepository.getExerciseProgress(id) : {}
  );
  const [activeTab, setActiveTab] = useState<ExerciseSectionTabKey>("A");
  const [filterMode, setFilterMode] = useState<ExerciseFilterMode>("all");
  const [displayMode, setDisplayMode] = useState<ExerciseDisplayMode>("list");
  const [scriptMode, setScriptMode] = useState<ReadingScriptMode>(initialScript);
  const [showAllNl, setShowAllNl] = useState(true);
  const [focusIndex, setFocusIndex] = useState(0);
  const [storySheetOpen, setStorySheetOpen] = useState(false);
  const [storySheetParaIdx, setStorySheetParaIdx] = useState<number | null>(null);
  const [activeGrammarTerm, setActiveGrammarTerm] = useState<string | null>(null);

  const tabs = useMemo(
    () => (story ? buildExerciseTabs(story, progressMap) : []),
    [story, progressMap]
  );

  const overall = useMemo(() => computeOverallProgress(tabs), [tabs]);

  const resolvedTab = useMemo(() => {
    const found = tabs.find((t) => t.key === activeTab);
    return found ?? tabs[0] ?? null;
  }, [tabs, activeTab]);

  const resumeTarget = useMemo(
    () => (story ? findResumeTarget(story, progressMap) : null),
    [story, progressMap]
  );

  const focusItems = useMemo(() => {
    if (!story || !resolvedTab) return [];
    const all = flattenTrackableItems(story).filter((it) => it.tabKey === resolvedTab.key);
    if (filterMode === "practice") {
      return all.filter((it) => progressMap[it.qKey] === "practice");
    }
    return all;
  }, [story, resolvedTab, filterMode, progressMap]);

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

  const handleCycleScriptMode = () => {
    const nextIdx = (SCRIPT_ORDER.indexOf(scriptMode) + 1) % SCRIPT_ORDER.length;
    const next = SCRIPT_ORDER[nextIdx];
    setScriptMode(next);
    studyContentRepository.setReadingPreferences({ scriptMode: next });
  };

  const handleResume = () => {
    if (!resumeTarget || !story) return;
    setFilterMode("all");
    setActiveTab(resumeTarget.tabKey);
    const tabItems = flattenTrackableItems(story).filter((it) => it.tabKey === resumeTarget.tabKey);
    const targetIdx = tabItems.findIndex((it) => it.qKey === resumeTarget.qKey);
    setFocusIndex(targetIdx >= 0 ? targetIdx : 0);
    setDisplayMode("focus");
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleOpenStoryParagraph = (paraIdx: number | null) => {
    setStorySheetParaIdx(paraIdx);
    setStorySheetOpen(true);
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
            <Text style={[styles.backPillText, { color: theme.onPrimary }]}>Terug</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const visibleExercises = (resolvedTab?.exercises ?? []).filter((ex) =>
    hasVisibleRowsUnderFilter(ex, progressMap, filterMode)
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <View style={styles.topBarInner}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Terug">
            <ArrowLeft size={22} color={theme.textPrimary} />
          </Pressable>
          <View style={styles.headerMeta}>
            <Text style={[styles.kicker, { color: theme.primaryText }]}>
              OEFENINGEN ({story.sourceSection})
            </Text>
            <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
              {story.titleNl || story.titleSuraytLat}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              handleOpenStoryParagraph(null);
            }}
            style={[
              styles.storyBtn,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <BookOpen size={13} color={theme.primaryText} />
            <Text style={[styles.storyBtnText, { color: theme.textPrimary }]}>Verhaal</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 42) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ExerciseSummaryHeader
          overall={overall}
          tabs={tabs}
          activeTab={resolvedTab?.key ?? "A"}
          onSelectTab={(nextKey) => {
            setActiveTab(nextKey);
            setFocusIndex(0);
          }}
          filterMode={filterMode}
          onToggleFilter={() => {
            setFilterMode((prev) => (prev === "all" ? "practice" : "all"));
            setFocusIndex(0);
          }}
          scriptMode={scriptMode}
          onCycleScriptMode={handleCycleScriptMode}
          showNl={showAllNl}
          onToggleShowNl={() => setShowAllNl((prev) => !prev)}
          displayMode={displayMode}
          onToggleDisplayMode={() => setDisplayMode((prev) => (prev === "list" ? "focus" : "list"))}
          canResume={Boolean(resumeTarget)}
          onResume={handleResume}
        />

        {resolvedTab && (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.primaryText }]}>
              {resolvedTab.titleNl}
            </Text>
            <Text style={[styles.sectionMeta, { color: theme.textSecondary }]}>
              {resolvedTab.understoodCount} van {resolvedTab.totalCount} begrepen
            </Text>
          </View>
        )}

        {displayMode === "focus" ? (
          <ExerciseFocusView
            items={focusItems}
            activeIndex={focusIndex}
            onChangeIndex={setFocusIndex}
            progressMap={progressMap}
            filterMode={filterMode}
            scriptMode={scriptMode}
            showAllNl={showAllNl}
            onSetStatus={handleSetStatus}
            onOpenStoryParagraph={(pIdx) => handleOpenStoryParagraph(pIdx)}
          />
        ) : visibleExercises.length === 0 ? (
          <View
            style={[
              styles.emptyFilterBox,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.emptyFilterText, { color: theme.textSecondary }]}>
              {filterMode === "practice"
                ? "Geen onderdelen gemarkeerd als 'Nog oefenen' in dit tabblad."
                : "Geen oefeningen beschikbaar in dit tabblad."}
            </Text>
          </View>
        ) : (
          <View style={styles.listStack}>
            {visibleExercises.map((ex) => {
              if (ex.layout === "grouped" || ex.layout === "table") {
                return (
                  <GroupedGrammarCard
                    key={ex.id}
                    exercise={ex}
                    progressMap={progressMap}
                    filterMode={filterMode}
                    scriptMode={scriptMode}
                    showAllNl={showAllNl}
                    onSetStatus={handleSetStatus}
                    onOpenStoryParagraph={(pIdx) => handleOpenStoryParagraph(pIdx)}
                    onOpenGrammarTerm={setActiveGrammarTerm}
                  />
                );
              }

              return (
                <View key={ex.id} style={styles.questionStack}>
                  {ex.items.map((row, rIdx) => {
                    if (!isTrackableExerciseRow(row)) return null;
                    const qKey = `${ex.id}_${rIdx}`;
                    if (filterMode === "practice" && progressMap[qKey] !== "practice") {
                      return null;
                    }
                    return (
                      <OpenQuestionCard
                        key={qKey}
                        qKey={qKey}
                        row={row}
                        status={progressMap[qKey]}
                        scriptMode={scriptMode}
                        showAllNl={showAllNl}
                        onSetStatus={handleSetStatus}
                        onOpenStoryParagraph={(pIdx) => handleOpenStoryParagraph(pIdx)}
                      />
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <ExerciseStorySheet
        visible={storySheetOpen}
        storyTitleNl={story.titleNl || story.titleSuraytLat}
        paragraphs={story.paragraphs}
        highlightedIndex={storySheetParaIdx}
        scriptMode={scriptMode}
        onClose={() => setStorySheetOpen(false)}
      />

      <GrammarTermSheet termKey={activeGrammarTerm} onClose={() => setActiveGrammarTerm(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarInner: {
    ...centeredContentStyle,
    flexDirection: "row",
    alignItems: "center",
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
  scrollContent: {
    ...centeredContentStyle,
    padding: 16,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    flex: 1,
  },
  sectionMeta: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 11.5 },
  listStack: { gap: 14 },
  questionStack: { gap: 10 },
  emptyFilterBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    alignItems: "center",
  },
  emptyFilterText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13.5,
    textAlign: "center",
  },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  backPill: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  backPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13 },
});
