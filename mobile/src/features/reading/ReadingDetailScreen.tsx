import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Circle,
  ClipboardList,
  Eye,
  EyeOff,
  Languages,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import {
  ReadingGlossaryItem,
  ReadingTextItem,
  studyContentRepository,
  wordRepository,
} from "../../core/db/repositories";
import { useSuryoyeTheme } from "../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { ReadingGlossarySheet } from "./components/ReadingGlossarySheet";
import {
  alignParagraphSentences,
  buildOfflineWordAudioIndex,
} from "./model/readingTextModel";

type ScriptMode = "both" | "serto" | "latin";

/**
 * Qëryono story reader featuring sentence-aligned bi-script cards, interactive
 * inline Fušoqe glosses, opt-in Dutch paragraph translations, Serto tap-to-peek,
 * dedicated author colophon, and full-page exercise navigation.
 */
export default function ReadingDetailScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
      (story?.paragraphs ?? []).map((para) => ({
        para,
        sentences: alignParagraphSentences(para, glossaryByNum),
      })),
    [story, glossaryByNum]
  );

  const [scriptMode, setScriptMode] = useState<ScriptMode>("both");
  const [showAllTranslations, setShowAllTranslations] = useState(false);
  const [revealedParaNl, setRevealedParaNl] = useState<Record<number, boolean>>({});
  const [peekedSentences, setPeekedSentences] = useState<Record<string, boolean>>({});
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [selectedGlossary, setSelectedGlossary] = useState<ReadingGlossaryItem | null>(null);
  const [activeParaNums, setActiveParaNums] = useState<number[] | null>(null);
  const [isCompleted, setIsCompleted] = useState<boolean>(() =>
    id ? studyContentRepository.getCompletedReadingIds().has(id) : false
  );

  const hasAnyNlTranslation = useMemo(
    () => (story?.paragraphs ?? []).some((p) => p.nl.trim().length > 0),
    [story]
  );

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

  const modeOptions: { key: ScriptMode; label: string }[] = [
    { key: "both", label: "Beide" },
    { key: "serto", label: "Alleen Serto" },
    { key: "latin", label: "Alleen Latijn" },
  ];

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
        {story.glossary.length > 0 && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedGlossary(null);
              setActiveParaNums(null);
              setGlossaryOpen(true);
            }}
            style={[
              styles.glossaryChipBtn,
              { backgroundColor: theme.primarySoft, borderColor: theme.primary },
            ]}
            accessibilityLabel="Open woordenlijst"
          >
            <BookOpen size={13} color={theme.primary} />
            <Text style={[styles.glossaryChipText, { color: theme.primary }]}>
              Fušoqe ({story.glossary.length})
            </Text>
          </Pressable>
        )}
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
                  setScriptMode(opt.key);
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

        {hasAnyNlTranslation && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setShowAllTranslations((prev) => !prev);
            }}
            style={[
              styles.translationToggle,
              {
                backgroundColor: showAllTranslations ? theme.primarySoft : theme.surfaceElevated,
                borderColor: showAllTranslations ? theme.primary : theme.border,
              },
            ]}
          >
            <Languages
              size={14}
              color={showAllTranslations ? theme.primary : theme.textSecondary}
            />
            <Text
              style={[
                styles.translationToggleText,
                { color: showAllTranslations ? theme.primary : theme.textSecondary },
              ]}
            >
              {showAllTranslations
                ? "Verberg Nederlandse vertaling"
                : "Toon Nederlandse vertaling (hulp)"}
            </Text>
          </Pressable>
        )}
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
            {scriptMode === "serto"
              ? "Tik op een zin om even het Latijnse schrift te bekijken."
              : story.glossary.length > 0
                ? "Tik op onderstreepte woorden voor directe Nederlandse uitleg (Fušoqe)."
                : "Lees op eigen tempo in Serto en Latijns schrift."}
          </Text>
        </View>

        {alignedParagraphs.map(({ para, sentences }, pIdx) => {
          const paraNums = Array.from(new Set(sentences.flatMap((s) => s.footnoteNums)));
          const isNlVisible = showAllTranslations || Boolean(revealedParaNl[pIdx]);
          return (
            <View
              key={`${story.id}_p_${pIdx}`}
              style={[
                styles.paraCard,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
              ]}
            >
              {sentences.map((sent, sIdx) => {
                const sentKey = `${pIdx}_${sIdx}`;
                const isPeeked = Boolean(peekedSentences[sentKey]);
                const showSerto =
                  (scriptMode === "both" || scriptMode === "serto") && Boolean(sent.serto);
                const showLatin =
                  (scriptMode === "both" ||
                    scriptMode === "latin" ||
                    (scriptMode === "serto" && isPeeked)) &&
                  Boolean(sent.latin);

                return (
                  <View
                    key={sentKey}
                    style={[
                      styles.sentenceBlock,
                      sIdx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: theme.border,
                        paddingTop: 10,
                      },
                    ]}
                  >
                    {showSerto && (
                      <Pressable
                        disabled={scriptMode !== "serto"}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setPeekedSentences((prev) => ({ ...prev, [sentKey]: !prev[sentKey] }));
                        }}
                      >
                        <Text style={[styles.paraSerto, { color: theme.textPrimary }]}>
                          {padSertoText(sent.serto)}
                        </Text>
                      </Pressable>
                    )}

                    {showLatin && (
                      <Text style={[styles.paraLatin, { color: theme.textSecondary }]}>
                        {sent.tokens.map((tok, tIdx) => {
                          if (tok.footnoteNum === null) {
                            return <React.Fragment key={tIdx}>{tok.text}</React.Fragment>;
                          }
                          const gItem = glossaryByNum.get(tok.footnoteNum) ?? null;
                          return (
                            <Text
                              key={tIdx}
                              onPress={() => {
                                if (!gItem) return;
                                Haptics.selectionAsync();
                                setSelectedGlossary(gItem);
                                setActiveParaNums(paraNums);
                                setGlossaryOpen(true);
                              }}
                              style={[
                                styles.glossedWord,
                                { color: theme.primary, textDecorationColor: theme.primary },
                              ]}
                            >
                              {tok.text}
                            </Text>
                          );
                        })}
                      </Text>
                    )}
                  </View>
                );
              })}

              {(Boolean(para.nl) || paraNums.length > 0) && (
                <View style={[styles.paraFooter, { borderTopColor: theme.border }]}>
                  {Boolean(para.nl) && (
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync();
                        setRevealedParaNl((prev) => ({ ...prev, [pIdx]: !prev[pIdx] }));
                      }}
                      style={styles.paraFooterBtn}
                    >
                      {isNlVisible ? (
                        <EyeOff size={13} color={theme.textMuted} />
                      ) : (
                        <Eye size={13} color={theme.textMuted} />
                      )}
                      <Text style={[styles.paraFooterText, { color: theme.textMuted }]}>
                        {isNlVisible ? "Verberg vertaling" : "Vertaling"}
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
                      style={styles.paraFooterBtn}
                    >
                      <BookOpen size={13} color={theme.primary} />
                      <Text style={[styles.paraFooterText, { color: theme.primary }]}>
                        Woorden ({paraNums.length})
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}

              {Boolean(para.nl) && isNlVisible && (
                <View style={[styles.nlBox, { backgroundColor: theme.surface }]}>
                  <Text style={[styles.nlBadge, { color: theme.textMuted }]}>
                    Nederlandse vertaalhulp
                  </Text>
                  <Text style={[styles.paraNl, { color: theme.textSecondary }]}>{para.nl}</Text>
                </View>
              )}
            </View>
          );
        })}

        {(Boolean(story.authorLat) || Boolean(story.authorSerto)) && (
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

        {story.exercises.length > 0 && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              router.push(`/reading/exercises/${story.id}` as any);
            }}
            style={({ pressed }) => [
              styles.exerciseLinkCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.border,
                opacity: pressed ? 0.84 : 1,
              },
            ]}
          >
            <View style={[styles.exerciseIconWrap, { backgroundColor: theme.primarySoft }]}>
              <ClipboardList size={18} color={theme.primary} />
            </View>
            <View style={styles.exerciseLinkMeta}>
              <Text style={[styles.exerciseLinkTitle, { color: theme.textPrimary }]}>
                Begripsoefeningen bij dit verhaal
              </Text>
              <Text style={[styles.exerciseLinkSub, { color: theme.textSecondary }]}>
                {story.exercises.length} opdrachten op een eigen overzichtspagina
              </Text>
            </View>
            <ChevronRight size={18} color={theme.textMuted} />
          </Pressable>
        )}

        <Pressable
          onPress={handleToggleCompleted}
          style={({ pressed }) => [
            styles.completeBtn,
            {
              backgroundColor: isCompleted ? theme.oliveSoft : theme.primary,
              borderColor: isCompleted ? theme.olive : theme.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          {isCompleted ? (
            <CheckCircle2 size={18} color={theme.olive} />
          ) : (
            <Circle size={18} color="#FFFFFF" />
          )}
          <Text style={[styles.completeBtnText, { color: isCompleted ? theme.olive : "#FFFFFF" }]}>
            {isCompleted ? "Verhaal gelezen (tik om te wijzigen)" : "Markeer verhaal als gelezen"}
          </Text>
        </Pressable>
      </ScrollView>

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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerMeta: { flex: 1 },
  kicker: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10, letterSpacing: 0.9 },
  headerTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 16, marginTop: 1 },
  glossaryChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  glossaryChipText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  controlsWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, gap: 8 },
  modeRow: { flexDirection: "row", gap: 8 },
  modeBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 7,
    alignItems: "center",
  },
  modeLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  translationToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  translationToggleText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  scrollContent: { padding: 16, gap: 12 },
  storyHeaderCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 4 },
  storyHeaderSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 25,
    lineHeight: 40,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  storyHeaderLat: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 17 },
  storyHeaderNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 14 },
  storyHint: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, marginTop: 4 },
  paraCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  sentenceBlock: { gap: 6 },
  paraSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 36,
    paddingHorizontal: 6,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  paraLatin: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 15, lineHeight: 23 },
  glossedWord: {
    fontFamily: SURAYT_FONTS.latinBold,
    textDecorationLine: "underline",
    textDecorationStyle: "dotted",
  },
  paraFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  paraFooterBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 2 },
  paraFooterText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 12 },
  nlBox: { borderRadius: 10, padding: 10, gap: 3 },
  nlBadge: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 10, textTransform: "uppercase" },
  paraNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, lineHeight: 20 },
  colophon: { alignItems: "flex-end", paddingHorizontal: 6, paddingVertical: 4, gap: 2 },
  colophonLabel: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11, textTransform: "uppercase" },
  colophonSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 19,
    lineHeight: 30,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  colophonLat: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13 },
  exerciseLinkCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  exerciseIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseLinkMeta: { flex: 1, gap: 2 },
  exerciseLinkTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  exerciseLinkSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12 },
  emptyWrap: { flex: 1, justifyContent: "center", alignItems: "center", gap: 14, padding: 24 },
  emptyText: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 15 },
  backPill: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10 },
  backPillText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14, color: "#FFFFFF" },
  completeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  completeBtnText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
});
