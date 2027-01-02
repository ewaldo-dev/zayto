import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { BookOpen, CheckCircle2, RotateCcw, Volume2 } from "lucide-react-native";
import {
  EmptyStateView,
  KeyboardScrollSpacer,
  NavRowCard,
  SearchField,
  SectionHeader,
  SurfaceCard,
} from "@suryoye-ui";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import {
  GrammarSectionItem,
  type ParadigmFormEntry,
  type ParadigmGroup,
  paradigmRepository,
  readingProgressRepository,
  ReadingTextItem,
  studyContentRepository,
} from "../../../core/db/repositories";
import { hasPlayableAudio } from "../../../engine/audioSequenceModel";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { cleanSertoDisplay, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { ParadigmGroupsSection } from "../../paradigms/components/ParadigmGroupsSection";
import { ParadigmModal } from "../../paradigms/components/ParadigmModal";
import {
  buildParadigmCategorySummaries,
  buildParadigmWriteRoute,
  groupParadigmsForCatalog,
  type ParadigmCategory,
} from "../../paradigms/model/paradigmModel";
import {
  buildParadigmSearchIndex,
  searchParadigmGroups,
} from "../../paradigms/model/paradigmSearch";

export type ReferencePaneMode = "readings" | "surcofo";

interface SurcofoGroup {
  key: string;
  labelNl: string;
  sections: GrammarSectionItem[];
}

function classifySurcofoGroup(sourceSection: string): "basis" | "verbs" | "calendar" {
  const minor = Number.parseInt(sourceSection.split(".")[1] ?? "0", 10);
  if (minor <= 2) return "basis";
  if (minor >= 11) return "calendar";
  return "verbs";
}

interface ReferenceLibraryPaneProps {
  mode: ReferencePaneMode;
  isActive?: boolean;
}

/**
 * Reusable in-place reference list for Qëryono stories (Verhalen) and Surcofo
 * grammar topics (Grammatica). Every item opens a dedicated full-width detail page.
 */
export const ReferenceLibraryPane: React.FC<ReferenceLibraryPaneProps> = ({
  mode,
  isActive = true,
}) => {
  const theme = useSuryoyeTheme();
  const router = useRouter();

  const [prevMode, setPrevMode] = useState<ReferencePaneMode>(mode);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedParadigm, setSelectedParadigm] = useState<ParadigmGroup | null>(null);
  if (mode !== prevMode) {
    setPrevMode(mode);
    setSearchQuery("");
    if (selectedParadigm) setSelectedParadigm(null);
  }

  useEffect(() => {
    if (!isActive) {
      setSelectedParadigm(null);
    }
  }, [isActive]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    mode === "readings" ? readingProgressRepository.getCompletedReadingIds() : new Set()
  );
  const [bookmarks, setBookmarks] = useState<Record<string, number>>(() =>
    mode === "readings" ? readingProgressRepository.getAllReadingBookmarks() : {}
  );

  useFocusEffect(
    useCallback(() => {
      if (mode !== "readings") return;
      setCompletedIds(readingProgressRepository.getCompletedReadingIds());
      setBookmarks(readingProgressRepository.getAllReadingBookmarks());
    }, [mode])
  );

  const readings = useMemo<ReadingTextItem[]>(
    () => (mode === "readings" ? studyContentRepository.getAllReadingTexts() : []),
    [mode]
  );

  const surcofoSections = useMemo<GrammarSectionItem[]>(
    () => (mode === "surcofo" ? studyContentRepository.getSurcofoSections() : []),
    [mode]
  );

  const paradigmCatalog = useMemo(() => {
    if (mode !== "surcofo" || !paradigmRepository.hasParadigms()) {
      return { categories: [], searchIndex: [] };
    }
    const grouped = groupParadigmsForCatalog(paradigmRepository.getAllParadigmsWithForms());
    return {
      categories: buildParadigmCategorySummaries(grouped),
      searchIndex: buildParadigmSearchIndex([
        ...grouped.verbs,
        ...grouped.adjectives,
        ...grouped.other,
      ]),
    };
  }, [mode]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const filterKey = `${mode}::${normalizedQuery}`;
  const prevFilterKeyRef = useRef(filterKey);
  const pendingScrollResetRef = useRef(false);
  const scrollResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingScrollReset = useCallback(() => {
    pendingScrollResetRef.current = false;
    if (scrollResetTimeoutRef.current !== null) {
      clearTimeout(scrollResetTimeoutRef.current);
      scrollResetTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (prevFilterKeyRef.current === filterKey) return;
    prevFilterKeyRef.current = filterKey;
    clearPendingScrollReset();
    pendingScrollResetRef.current = true;
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    scrollResetTimeoutRef.current = setTimeout(() => {
      pendingScrollResetRef.current = false;
      scrollResetTimeoutRef.current = null;
    }, 250);
    return () => {
      clearPendingScrollReset();
    };
  }, [filterKey, clearPendingScrollReset]);

  const handleContentSizeChange = useCallback(() => {
    if (!pendingScrollResetRef.current) return;
    clearPendingScrollReset();
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [clearPendingScrollReset]);

  const handleScrollBeginDrag = useCallback(() => {
    clearPendingScrollReset();
  }, [clearPendingScrollReset]);

  const filteredReadings = useMemo(() => {
    if (!normalizedQuery) return readings;
    return readings.filter((story) => {
      const hay =
        `${story.titleNl} ${story.titleSuraytLat} ${story.titleSuraytSerto}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [readings, normalizedQuery]);

  const surcofoGroups = useMemo<SurcofoGroup[]>(() => {
    const filtered = normalizedQuery
      ? surcofoSections.filter((sec) => {
          const hay = `${sec.titleNl} ${sec.summaryNl} ${sec.sourceSection}`.toLowerCase();
          return hay.includes(normalizedQuery);
        })
      : surcofoSections;

    const groups: SurcofoGroup[] = [
      { key: "basis", labelNl: "Basisgrammatica", sections: [] },
      { key: "verbs", labelNl: "Werkwoorden en tijden", sections: [] },
      { key: "calendar", labelNl: "Cijfers en kalender", sections: [] },
    ];
    for (const sec of filtered) {
      const bucket = classifySurcofoGroup(sec.sourceSection);
      const target = groups.find((g) => g.key === bucket);
      target?.sections.push(sec);
    }
    return groups.filter((g) => g.sections.length > 0);
  }, [surcofoSections, normalizedQuery]);

  const paradigmMatches = useMemo(
    () =>
      mode === "surcofo" && normalizedQuery.length > 0
        ? searchParadigmGroups(paradigmCatalog.searchIndex, searchQuery)
        : [],
    [mode, normalizedQuery, paradigmCatalog.searchIndex, searchQuery]
  );

  const handleSelectParadigmCategory = useCallback(
    (category: ParadigmCategory) => {
      router.push({ pathname: "/paradigms/[group]", params: { group: category } });
    },
    [router]
  );

  const handleOpenWriteParadigmForm = useCallback(
    (form: ParadigmFormEntry) => {
      setSelectedParadigm(null);
      router.push(buildParadigmWriteRoute(form));
    },
    [router]
  );

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        testID="reference-library-scroll"
        onContentSizeChange={handleContentSizeChange}
        onScrollBeginDrag={handleScrollBeginDrag}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchWrap}>
          <SearchField
            value={searchQuery}
            onChangeText={setSearchQuery}
            size="sm"
            placeholder={
              mode === "readings" ? "Zoek een verhaal..." : "Zoek op grammatica of rijtje..."
            }
            clearAccessibilityLabel="Zoekveld wissen"
          />
        </View>

        {mode === "readings" ? (
          <>
            {normalizedQuery.length === 0 && (
              <Text style={[styles.introText, { color: theme.textSecondary }]}>
                Verhalen (Qëryono): lees authentieke Surayt-verhalen in Serto en Latijns schrift,
                met woordverklaringen (Fušoqe), optionele Nederlandse vertaalhulp en
                begripsoefeningen.
              </Text>
            )}
            {filteredReadings.length === 0 ? (
              <SurfaceCard padding="lg" style={styles.emptyCard}>
                <EmptyStateView
                  variant="inline"
                  message="Geen verhalen gevonden voor deze zoekterm."
                  actionLabel={normalizedQuery.length > 0 ? "Wis zoekopdracht" : undefined}
                  actionVariant="primary"
                  actionHaptic="selection"
                  actionIcon={RotateCcw}
                  onAction={normalizedQuery.length > 0 ? () => setSearchQuery("") : undefined}
                />
              </SurfaceCard>
            ) : (
              filteredReadings.map((story, idx) => {
                const totalParas = story.paragraphs.length;
                const glossaryCount = story.glossary.length;
                const hasAudio = story.paragraphs.some((p) => hasPlayableAudio(p));
                const isCompleted = completedIds.has(story.id);
                const savedPart = bookmarks[story.id] ?? 0;
                const showBookmark = !isCompleted && savedPart > 0 && totalParas > 1;
                const showDistinctNl =
                  Boolean(story.titleNl.trim()) &&
                  story.titleNl.trim().toLowerCase() !== story.titleSuraytLat.trim().toLowerCase();

                return (
                  <NavRowCard
                    key={story.id}
                    accent={isCompleted ? "olive" : undefined}
                    onPress={() => {
                      triggerSelectionHaptic();
                      router.push({ pathname: "/reading/[id]", params: { id: story.id } });
                    }}
                    leading={
                      <View
                        style={[
                          styles.orderBadge,
                          { backgroundColor: isCompleted ? theme.oliveSoft : theme.primarySoft },
                        ]}
                      >
                        {isCompleted ? (
                          <CheckCircle2 size={20} color={theme.oliveText} />
                        ) : (
                          <Text style={[styles.orderBadgeText, { color: theme.primaryText }]}>
                            {story.orderIndex || idx + 1}
                          </Text>
                        )}
                      </View>
                    }
                  >
                    {Boolean(story.titleSuraytSerto) && (
                      <Text style={[styles.storySerto, { color: theme.textPrimary }]}>
                        {padSertoText(cleanSertoDisplay(story.titleSuraytSerto))}
                      </Text>
                    )}
                    <Text style={[styles.storyLatin, { color: theme.textPrimary }]}>
                      {story.titleSuraytLat}
                    </Text>
                    {showDistinctNl && (
                      <Text style={[styles.storyNl, { color: theme.textSecondary }]}>
                        {story.titleNl}
                      </Text>
                    )}
                    <View style={styles.metaRow}>
                      <Text style={[styles.metaChip, { color: theme.textMuted }]}>
                        {totalParas} delen
                      </Text>
                      {hasAudio && (
                        <View style={styles.glossMeta}>
                          <Volume2 size={11} color={theme.primaryText} />
                          <Text style={[styles.metaChip, { color: theme.primaryText }]}>Audio</Text>
                        </View>
                      )}
                      {glossaryCount > 0 && (
                        <View style={styles.glossMeta}>
                          <BookOpen size={11} color={theme.primaryText} />
                          <Text style={[styles.metaChip, { color: theme.primaryText }]}>
                            {glossaryCount} woorden
                          </Text>
                        </View>
                      )}
                      {showBookmark && (
                        <Text style={[styles.metaChip, { color: theme.primaryText }]}>
                          Deel {Math.min(savedPart + 1, totalParas)} van {totalParas}
                        </Text>
                      )}
                      {isCompleted && (
                        <Text style={[styles.metaChip, { color: theme.oliveText }]}>Gelezen</Text>
                      )}
                    </View>
                  </NavRowCard>
                );
              })
            )}
          </>
        ) : (
          <>
            {normalizedQuery.length === 0 && (
              <Text style={[styles.introText, { color: theme.textSecondary }]}>
                Grammatica (Surcofo): overzicht van lidwoorden, voornaamwoorden, werkwoordstammen,
                tijden, cijfers en kalender. Tik op een onderwerp voor de volledige pagina.
              </Text>
            )}
            {surcofoGroups.length === 0 && paradigmMatches.length === 0 ? (
              <SurfaceCard padding="lg" style={styles.emptyCard}>
                <EmptyStateView
                  variant="inline"
                  message="Geen grammaticaonderwerpen gevonden voor deze zoekterm."
                  actionLabel={normalizedQuery.length > 0 ? "Wis zoekopdracht" : undefined}
                  actionVariant="primary"
                  actionHaptic="selection"
                  actionIcon={RotateCcw}
                  onAction={normalizedQuery.length > 0 ? () => setSearchQuery("") : undefined}
                />
              </SurfaceCard>
            ) : (
              <>
                <ParadigmGroupsSection
                  query={searchQuery}
                  categories={paradigmCatalog.categories}
                  matches={paradigmMatches}
                  theme={theme}
                  onSelectCategory={handleSelectParadigmCategory}
                  onSelectMatch={(match) => setSelectedParadigm(match.group)}
                />
                {surcofoGroups.map((group) => (
                  <View key={group.key} style={styles.groupBlock}>
                    <SectionHeader variant="kicker" title={group.labelNl} />
                    <View style={styles.groupList}>
                      {group.sections.map((sec) => {
                        const tableCount =
                          sec.blocks.subSections.length > 0
                            ? sec.blocks.subSections.reduce(
                                (sum, sub) => sum + sub.tables.length,
                                0
                              )
                            : sec.blocks.tables.filter(
                                (t) => !(t.length === 1 && t[0]?.length === 1)
                              ).length;
                        return (
                          <NavRowCard
                            key={sec.id}
                            onPress={() => {
                              triggerSelectionHaptic();
                              router.push({ pathname: "/surcofo/[id]", params: { id: sec.id } });
                            }}
                          >
                            <Text style={[styles.surcofoTitle, { color: theme.textPrimary }]}>
                              {sec.titleNl}
                            </Text>
                            <Text style={[styles.surcofoSub, { color: theme.textMuted }]}>
                              {tableCount} {tableCount === 1 ? "overzicht" : "overzichten"}
                            </Text>
                          </NavRowCard>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </>
            )}
          </>
        )}
        <KeyboardScrollSpacer insideTabBar />
      </ScrollView>

      <ParadigmModal
        group={isActive ? selectedParadigm : null}
        candidateSentences={
          isActive && selectedParadigm ? paradigmRepository.getTranslatedAudioSentences() : []
        }
        onOpenWriteForm={handleOpenWriteParadigmForm}
        onClose={() => setSelectedParadigm(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchWrap: {
    marginBottom: 2,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 12,
    ...centeredContentStyle,
  },
  introText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
  },
  emptyCard: {
    marginTop: 8,
  },
  orderBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  orderBadgeText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  storySerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 21,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
    marginBottom: 2,
  },
  storyLatin: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
  storyNl: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 13, marginTop: 2 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 6,
  },
  glossMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaChip: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 11 },
  groupBlock: { gap: 8, marginTop: 4 },
  groupList: { gap: 10 },
  surcofoTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, lineHeight: 20 },
  surcofoSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, marginTop: 2 },
});
