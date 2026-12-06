import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Circle,
  ClipboardList,
  Languages,
  Layers,
  List,
  Pause,
  Play,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  ReadingGlossaryItem,
  ReadingScriptMode,
  ReadingTextItem,
  ReadingViewMode,
  studyContentRepository,
  wordRepository,
} from "../../core/db/repositories";
import { suraytAudio } from "../../engine/audio";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { ReadingAudioBar } from "./components/ReadingAudioBar";
import { ReadingGlossarySheet } from "./components/ReadingGlossarySheet";
import { ReadingPaginationBar } from "./components/ReadingPaginationBar";
import { ReadingSentenceBlock } from "./components/ReadingSentenceBlock";
import {
  alignParagraphSentences,
  buildOfflineWordAudioIndex,
} from "./model/readingTextModel";

/**
 * Modular Qëryono story reader with paged/full view modes, persisted bookmarks,
 * paragraph-level story audio with floating mini-player, inline Serto and Latin
 * Fušoqe glosses, per-sentence Dutch toggles, and instant header access to exercises.
 */
export default function ReadingDetailScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { id } = useLocalSearchParams<{ id: string }>();

  const story = useMemo<ReadingTextItem | null>(
    () => (id ? studyContentRepository.getReadingTextById(id) : null),
    [id]
  );

  const glossaryByNum = useMemo(() => {
    const map = new Map<number, ReadingGlossaryItem>();
    for (const item of story?.glossary ?? []) {
      map.set(item.num, item);
    }
    return map;
  }, [story]);

  const audioIndex = useMemo(
    () => buildOfflineWordAudioIndex(wordRepository.getWordsWithAudio()),
    []
  );

  const alignedParagraphs = useMemo(
    () =>
      (story?.paragraphs ?? []).map((para, pIdx) => ({
        pIdx,
        para,
        sentences: alignParagraphSentences(para, glossaryByNum),
      })),
    [story, glossaryByNum]
  );

  const audioParaIndices = useMemo(
    () =>
      alignedParagraphs
        .filter((entry) => Boolean(entry.para.audioUrl))
        .map((entry) => entry.pIdx),
    [alignedParagraphs]
  );

  const initialPrefs = useMemo(() => studyContentRepository.getReadingPreferences(), []);
  const initialBookmark = useMemo(() => {
    if (!id || alignedParagraphs.length === 0) return 0;
    const saved = studyContentRepository.getReadingBookmark(id);
    return Math.min(saved, Math.max(0, alignedParagraphs.length - 1));
  }, [id, alignedParagraphs.length]);

  const [scriptMode, setScriptMode] = useState<ReadingScriptMode>(initialPrefs.scriptMode);
  const [viewMode, setViewMode] = useState<ReadingViewMode>(initialPrefs.viewMode);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1.0>(initialPrefs.playbackRate);
  const [currentParaIdx, setCurrentParaIdx] = useState<number>(initialBookmark);
  const [activeAudioParaIdx, setActiveAudioParaIdx] = useState<number>(
    audioParaIndices.includes(initialBookmark) ? initialBookmark : (audioParaIndices[0] ?? 0)
  );
  const [showAllTranslations, setShowAllTranslations] = useState(false);
  const [revealedSentNl, setRevealedSentNl] = useState<Record<string, boolean>>({});
  const [peekedSentences, setPeekedSentences] = useState<Record<string, boolean>>({});
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [selectedGlossary, setSelectedGlossary] = useState<ReadingGlossaryItem | null>(null);
  const [activeParaNums, setActiveParaNums] = useState<number[] | null>(null);
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    id ? studyContentRepository.getCompletedReadingIds().has(id) : false
  );

  const playbackSnapshot = useSyncExternalStore(
    suraytAudio.subscribe,
    suraytAudio.getPlaybackState,
    suraytAudio.getPlaybackState
  );

  useFocusEffect(
    useCallback(() => {
      return () => {
        suraytAudio.stop();
      };
    }, [])
  );

  const hasAnyNlTranslation = useMemo(
    () => (story?.paragraphs ?? []).some((p) => p.nl.trim().length > 0),
    [story]
  );

  const updateScriptMode = (next: ReadingScriptMode) => {
    setScriptMode(next);
    studyContentRepository.setReadingPreferences({ scriptMode: next });
  };

  const updateViewMode = (next: ReadingViewMode) => {
    setViewMode(next);
    studyContentRepository.setReadingPreferences({ viewMode: next });
  };

  const goToParagraph = useCallback(
    (nextIdx: number) => {
      if (!story) return;
      const clamped = Math.max(0, Math.min(alignedParagraphs.length - 1, nextIdx));
      setCurrentParaIdx(clamped);
      studyContentRepository.setReadingBookmark(story.id, clamped);
      if (alignedParagraphs[clamped]?.para.audioUrl) {
        setActiveAudioParaIdx(clamped);
      }
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    },
    [story, alignedParagraphs]
  );

  const playbackAdvanceRef = useRef<{
    play: (pIdx: number, rateOverride?: 0.75 | 1.0) => void;
    rate: 0.75 | 1.0;
  }>({
    play: () => {},
    rate: playbackRate,
  });

  const playParagraphAudio = useCallback(
    (pIdx: number, rateOverride?: 0.75 | 1.0) => {
      if (!story) return;
      const entry = alignedParagraphs[pIdx];
      if (!entry?.para.audioUrl) return;
      const itemId = `${story.id}_para_${pIdx}`;
      const rate = rateOverride ?? playbackRate;

      if (
        playbackSnapshot.activeItemId === itemId &&
        (playbackSnapshot.status === "playing" || playbackSnapshot.status === "loading") &&
        rateOverride === undefined
      ) {
        suraytAudio.stop();
        return;
      }

      setActiveAudioParaIdx(pIdx);
      if (viewMode === "paged" && pIdx !== currentParaIdx) {
        goToParagraph(pIdx);
      }

      const nextAudioPos = audioParaIndices.indexOf(pIdx) + 1;
      const nextAudioIdx =
        nextAudioPos > 0 && nextAudioPos < audioParaIndices.length
          ? audioParaIndices[nextAudioPos]
          : null;

      suraytAudio.playPronunciation(
        itemId,
        entry.para.audioUrl,
        rate,
        entry.para.audioAltUrl,
        () => {
          if (nextAudioIdx !== null) {
            playbackAdvanceRef.current.play(nextAudioIdx, playbackAdvanceRef.current.rate);
          }
        }
      );
    },
    [
      story,
      alignedParagraphs,
      playbackRate,
      playbackSnapshot.activeItemId,
      playbackSnapshot.status,
      viewMode,
      currentParaIdx,
      goToParagraph,
      audioParaIndices,
    ]
  );

  useEffect(() => {
    playbackAdvanceRef.current = {
      play: playParagraphAudio,
      rate: playbackRate,
    };
  }, [playParagraphAudio, playbackRate]);

  const handleToggleSpeed = () => {
    const nextRate: 0.75 | 1.0 = playbackRate === 1.0 ? 0.75 : 1.0;
    setPlaybackRate(nextRate);
    studyContentRepository.setReadingPreferences({ playbackRate: nextRate });
    if (
      story &&
      playbackSnapshot.activeItemId === `${story.id}_para_${activeAudioParaIdx}` &&
      playbackSnapshot.status === "playing"
    ) {
      playParagraphAudio(activeAudioParaIdx, nextRate);
    }
  };

  const handleToggleCompleted = () => {
    if (!story) return;
    const next = studyContentRepository.toggleReadingCompleted(story.id);
    setIsCompleted(next);
    if (next) {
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
            Leestekst niet gevonden.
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

  const hasStoryAudio = audioParaIndices.length > 0;
  const currentAudioPos = audioParaIndices.indexOf(activeAudioParaIdx);
  const activeAudioItemId = `${story.id}_para_${activeAudioParaIdx}`;
  const isAudioBarPlaying =
    playbackSnapshot.activeItemId === activeAudioItemId && playbackSnapshot.status === "playing";
  const isAudioBarLoading =
    playbackSnapshot.activeItemId === activeAudioItemId && playbackSnapshot.status === "loading";

  const visibleParagraphs =
    viewMode === "paged"
      ? alignedParagraphs.slice(currentParaIdx, currentParaIdx + 1)
      : alignedParagraphs;

  const isOnFirstPage = viewMode === "full" || currentParaIdx === 0;
  const isOnLastPage =
    viewMode === "full" || currentParaIdx >= alignedParagraphs.length - 1;

  const modeOptions: { key: ReadingScriptMode; label: string }[] = [
    { key: "both", label: "Beide" },
    { key: "serto", label: "Alleen Serto" },
    { key: "latin", label: "Alleen Latijn" },
  ];

  const openExercises = () => {
    Haptics.selectionAsync();
    suraytAudio.stop();
    router.push(`/reading/exercises/${story.id}` as any);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Terug">
          <ArrowLeft size={22} color={theme.textPrimary} />
        </Pressable>
        <View style={styles.headerMeta}>
          <Text style={[styles.kicker, { color: theme.primary }]}>
            QËRYONO {story.sourceSection}
          </Text>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
            {story.titleNl || story.titleSuraytLat}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {story.glossary.length > 0 && (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setSelectedGlossary(null);
                setActiveParaNums(null);
                setGlossaryOpen(true);
              }}
              style={[
                styles.headerChipBtn,
                { backgroundColor: theme.primarySoft, borderColor: theme.primary },
              ]}
              accessibilityLabel="Open woordenlijst"
            >
              <BookOpen size={13} color={theme.primary} />
              <Text style={[styles.headerChipText, { color: theme.primary }]}>
                {story.glossary.length}
              </Text>
            </Pressable>
          )}
          {story.exercises.length > 0 && (
            <Pressable
              onPress={openExercises}
              style={[
                styles.headerChipBtn,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
              accessibilityLabel="Open oefeningen"
            >
              <ClipboardList size={13} color={theme.textPrimary} />
              <Text style={[styles.headerChipText, { color: theme.textPrimary }]}>Oefenen</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.controlsWrap}>
        <View style={styles.modeRow}>
          {modeOptions.map((opt) => {
            const active = scriptMode === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  Haptics.selectionAsync();
                  updateScriptMode(opt.key);
                }}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: active ? theme.primary : theme.surfaceElevated,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text
                  style={[styles.modeLabel, { color: active ? "#FFFFFF" : theme.textSecondary }]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.subControlRow}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              updateViewMode(viewMode === "paged" ? "full" : "paged");
            }}
            style={[
              styles.subControlBtn,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            {viewMode === "paged" ? (
              <Layers size={13} color={theme.primary} />
            ) : (
              <List size={13} color={theme.primary} />
            )}
            <Text style={[styles.subControlText, { color: theme.textPrimary }]}>
              {viewMode === "paged" ? "Deel voor deel" : "Volledig verhaal"}
            </Text>
          </Pressable>

          {hasAnyNlTranslation && (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                setShowAllTranslations((prev) => !prev);
              }}
              style={[
                styles.subControlBtn,
                {
                  backgroundColor: showAllTranslations ? theme.primarySoft : theme.surfaceElevated,
                  borderColor: showAllTranslations ? theme.primary : theme.border,
                },
              ]}
            >
              <Languages
                size={13}
                color={showAllTranslations ? theme.primary : theme.textSecondary}
              />
              <Text
                style={[
                  styles.subControlText,
                  { color: showAllTranslations ? theme.primary : theme.textSecondary },
                ]}
              >
                {showAllTranslations ? "Verberg NL" : "Alles in NL"}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: hasStoryAudio ? 24 : Math.max(insets.bottom + 28, 42) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isOnFirstPage && (
          <View
            style={[
              styles.storyHeaderCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            {Boolean(story.titleSuraytSerto) && (
              <Text style={[styles.storyHeaderSerto, { color: theme.textPrimary }]}>
                {padSertoText(story.titleSuraytSerto)}
              </Text>
            )}
            <Text style={[styles.storyHeaderLat, { color: theme.textPrimary }]}>
              {story.titleSuraytLat}
            </Text>
            {Boolean(story.titleNl) && (
              <Text style={[styles.storyHeaderNl, { color: theme.textSecondary }]}>
                {story.titleNl}
              </Text>
            )}
            <Text style={[styles.storyHint, { color: theme.textMuted }]}>
              {story.glossary.length > 0
                ? "Tik op gekleurde woorden in Serto of Latijn voor directe Nederlandse uitleg (Fušoqe)."
                : "Lees op eigen tempo in Serto en Latijns schrift."}
            </Text>
          </View>
        )}

        {visibleParagraphs.map(({ pIdx, para, sentences }) => {
          const paraNums = Array.from(new Set(sentences.flatMap((s) => s.footnoteNums)));
          const paraAudioId = `${story.id}_para_${pIdx}`;
          const isThisParaPlaying =
            playbackSnapshot.activeItemId === paraAudioId &&
            (playbackSnapshot.status === "playing" || playbackSnapshot.status === "loading");

          return (
            <View
              key={`${story.id}_p_${pIdx}`}
              style={[
                styles.paraCard,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: isThisParaPlaying ? theme.primary : theme.border,
                },
              ]}
            >
              <View style={[styles.paraHeader, { borderBottomColor: theme.border }]}>
                <Text style={[styles.paraIndexLabel, { color: theme.textMuted }]}>
                  Deel {pIdx + 1} van {alignedParagraphs.length}
                </Text>
                <View style={styles.paraHeaderActions}>
                  {Boolean(para.audioUrl) && (
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync();
                        playParagraphAudio(pIdx);
                      }}
                      hitSlop={6}
                      style={[
                        styles.paraChipBtn,
                        {
                          backgroundColor: isThisParaPlaying ? theme.primary : theme.primarySoft,
                          borderColor: theme.primary,
                        },
                      ]}
                    >
                      {isThisParaPlaying ? (
                        <Pause size={12} color="#FFFFFF" />
                      ) : (
                        <Play size={12} color={theme.primary} />
                      )}
                      <Text
                        style={[
                          styles.paraChipText,
                          { color: isThisParaPlaying ? "#FFFFFF" : theme.primary },
                        ]}
                      >
                        {isThisParaPlaying ? "Stop" : "Luister"}
                      </Text>
                    </Pressable>
                  )}

                  {paraNums.length > 0 && (
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedGlossary(null);
                        setActiveParaNums(paraNums);
                        setGlossaryOpen(true);
                      }}
                      hitSlop={6}
                      style={[
                        styles.paraChipBtn,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                      ]}
                    >
                      <BookOpen size={12} color={theme.primary} />
                      <Text style={[styles.paraChipText, { color: theme.primary }]}>
                        Woorden ({paraNums.length})
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {sentences.map((sent, sIdx) => {
                const sentKey = `${pIdx}_${sIdx}`;
                return (
                  <ReadingSentenceBlock
                    key={sentKey}
                    sentence={sent}
                    scriptMode={scriptMode}
                    glossaryByNum={glossaryByNum}
                    isFirstInParagraph={sIdx === 0}
                    isNlRevealed={showAllTranslations || Boolean(revealedSentNl[sentKey])}
                    isLatinPeeked={Boolean(peekedSentences[sentKey])}
                    onToggleNl={() =>
                      setRevealedSentNl((prev) => ({ ...prev, [sentKey]: !prev[sentKey] }))
                    }
                    onToggleLatinPeek={() =>
                      setPeekedSentences((prev) => ({ ...prev, [sentKey]: !prev[sentKey] }))
                    }
                    onPressGlossaryWord={(gItem) => {
                      setSelectedGlossary(gItem);
                      setActiveParaNums(paraNums);
                      setGlossaryOpen(true);
                    }}
                  />
                );
              })}
            </View>
          );
        })}

        {viewMode === "paged" && alignedParagraphs.length > 1 && (
          <ReadingPaginationBar
            currentIndex={currentParaIdx}
            total={alignedParagraphs.length}
            hasExercises={story.exercises.length > 0}
            onPrev={() => goToParagraph(currentParaIdx - 1)}
            onNext={() => goToParagraph(currentParaIdx + 1)}
            onOpenExercises={openExercises}
          />
        )}

        {isOnLastPage && (Boolean(story.authorLat) || Boolean(story.authorSerto)) && (
          <View style={styles.colophon}>
            <Text style={[styles.colophonLabel, { color: theme.textMuted }]}>Auteur</Text>
            {Boolean(story.authorSerto) && (
              <Text style={[styles.colophonSerto, { color: theme.textSecondary }]}>
                {padSertoText(story.authorSerto)}
              </Text>
            )}
            {Boolean(story.authorLat) && (
              <Text style={[styles.colophonLat, { color: theme.textSecondary }]}>
                {story.authorLat}
              </Text>
            )}
          </View>
        )}

        {isOnLastPage && (
          <Pressable
            onPress={handleToggleCompleted}
            style={[
              styles.completeBtn,
              {
                backgroundColor: isCompleted ? theme.oliveSoft : theme.surfaceElevated,
                borderColor: isCompleted ? theme.olive : theme.border,
              },
            ]}
          >
            {isCompleted ? (
              <CheckCircle2 size={18} color={theme.olive} />
            ) : (
              <Circle size={18} color={theme.textMuted} />
            )}
            <Text
              style={[
                styles.completeBtnText,
                { color: isCompleted ? theme.olive : theme.textPrimary },
              ]}
            >
              {isCompleted ? "Verhaal gelezen (tik om te wijzigen)" : "Markeer verhaal als gelezen"}
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {hasStoryAudio && (
        <ReadingAudioBar
          activeParagraphIndex={activeAudioParaIdx}
          totalParagraphs={alignedParagraphs.length}
          hasPrevAudio={currentAudioPos > 0}
          hasNextAudio={currentAudioPos >= 0 && currentAudioPos < audioParaIndices.length - 1}
          isPlaying={isAudioBarPlaying}
          isLoading={isAudioBarLoading}
          playbackRate={playbackRate}
          onTogglePlay={() => playParagraphAudio(activeAudioParaIdx)}
          onPrevAudio={() => {
            if (currentAudioPos > 0) {
              playParagraphAudio(audioParaIndices[currentAudioPos - 1]);
            }
          }}
          onNextAudio={() => {
            if (currentAudioPos >= 0 && currentAudioPos < audioParaIndices.length - 1) {
              playParagraphAudio(audioParaIndices[currentAudioPos + 1]);
            }
          }}
          onToggleSpeed={handleToggleSpeed}
        />
      )}

      <ReadingGlossarySheet
        visible={glossaryOpen}
        storyId={story.id}
        glossary={story.glossary}
        selectedItem={selectedGlossary}
        activeParagraphNums={activeParaNums}
        audioIndex={audioIndex}
        onSelectItem={setSelectedGlossary}
        onClose={() => setGlossaryOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerMeta: { flex: 1, minWidth: 0 },
  kicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, marginTop: 1 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  headerChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  controlsWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, gap: 8 },
  modeRow: { flexDirection: "row", gap: 8 },
  modeBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: "center",
  },
  modeLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  subControlRow: { flexDirection: "row", gap: 8 },
  subControlBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  subControlText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 4, gap: 14 },
  storyHeaderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  storyHeaderSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 24,
    lineHeight: 40,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  storyHeaderLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 17 },
  storyHeaderNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  storyHint: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, marginTop: 2, lineHeight: 17 },
  paraCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  paraHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  paraIndexLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  paraHeaderActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  paraChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  paraChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11.5 },
  colophon: { alignItems: "flex-end", paddingHorizontal: 4, paddingTop: 4, gap: 2 },
  colophonLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  colophonSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 18,
    lineHeight: 30,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  colophonLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12.5 },
  completeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  completeBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13.5 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  backPill: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  backPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 13, color: "#FFFFFF" },
});
