import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { BookOpen, CheckCircle2, ChevronRight, Search, Volume2, X } from "lucide-react-native";
import { triggerSelectionHaptic } from "../../../core/utils/hapticsUtils";
import {
  GrammarSectionItem,
  ReadingTextItem,
  studyContentRepository,
} from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { RADII } from "../../../theme/tokens";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";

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
}

/**
 * Reusable in-place reference list for Qëryono stories (Verhalen) and Surcofo
 * grammar topics (Grammatica). Every item opens a dedicated full-width detail page.
 */
export const ReferenceLibraryPane: React.FC<ReferenceLibraryPaneProps> = ({ mode }) => {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    mode === "readings" ? studyContentRepository.getCompletedReadingIds() : new Set()
  );
  const [bookmarks, setBookmarks] = useState<Record<string, number>>(() =>
    mode === "readings" ? studyContentRepository.getAllReadingBookmarks() : {}
  );

  useFocusEffect(
    useCallback(() => {
      if (mode !== "readings") return;
      setCompletedIds(studyContentRepository.getCompletedReadingIds());
      setBookmarks(studyContentRepository.getAllReadingBookmarks());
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

  const normalizedQuery = searchQuery.trim().toLowerCase();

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

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchFocusRing,
            searchFocused && { backgroundColor: theme.inputFocusRing },
          ]}
        >
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: searchFocused ? theme.olive : theme.inputBorder,
              },
            ]}
          >
            <Search size={15} color={searchFocused ? theme.oliveText : theme.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder={
                mode === "readings" ? "Zoek een verhaal..." : "Zoek op grammaticaonderwerp..."
              }
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.textPrimary }]}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery("")}
                hitSlop={8}
                accessibilityLabel="Zoekveld wissen"
              >
                <X size={15} color={theme.textMuted} />
              </Pressable>
            )}
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 38) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {mode === "readings" ? (
          <>
            <Text style={[styles.introText, { color: theme.textSecondary }]}>
              Verhalen (Qëryono): lees authentieke Surayt-verhalen in Serto en Latijns schrift, met
              woordverklaringen (Fušoqe), optionele Nederlandse vertaalhulp en begripsoefeningen.
            </Text>
            {filteredReadings.length === 0 ? (
              <Text style={[styles.emptyState, { color: theme.textMuted }]}>
                Geen verhalen gevonden voor deze zoekterm.
              </Text>
            ) : (
              filteredReadings.map((story, idx) => {
                const totalParas = story.paragraphs.length;
                const glossaryCount = story.glossary.length;
                const hasAudio = story.paragraphs.some((p) => Boolean(p.audioUrl));
                const isCompleted = completedIds.has(story.id);
                const savedPart = bookmarks[story.id] ?? 0;
                const showBookmark = !isCompleted && savedPart > 0 && totalParas > 1;
                const showDistinctNl =
                  Boolean(story.titleNl.trim()) &&
                  story.titleNl.trim().toLowerCase() !== story.titleSuraytLat.trim().toLowerCase();

                return (
                  <Pressable
                    key={story.id}
                    onPress={() => {
                      triggerSelectionHaptic();
                      router.push(`/reading/${story.id}` as any);
                    }}
                    style={({ pressed }) => [
                      styles.storyCard,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: isCompleted ? theme.olive : theme.border,
                        opacity: pressed ? 0.84 : 1,
                      },
                    ]}
                  >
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
                    <View style={styles.storyMeta}>
                      {Boolean(story.titleSuraytSerto) && (
                        <Text style={[styles.storySerto, { color: theme.textPrimary }]}>
                          {padSertoText(story.titleSuraytSerto)}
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
                            <Text style={[styles.metaChip, { color: theme.primaryText }]}>
                              Audio
                            </Text>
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
                    </View>
                    <ChevronRight size={20} color={theme.textMuted} />
                  </Pressable>
                );
              })
            )}
          </>
        ) : (
          <>
            <Text style={[styles.introText, { color: theme.textSecondary }]}>
              Grammatica (Surcofo): overzicht van lidwoorden, voornaamwoorden, werkwoordstammen,
              tijden, cijfers en kalender. Tik op een onderwerp voor de volledige pagina.
            </Text>
            {surcofoGroups.length === 0 ? (
              <Text style={[styles.emptyState, { color: theme.textMuted }]}>
                Geen grammaticaonderwerpen gevonden voor deze zoekterm.
              </Text>
            ) : (
              surcofoGroups.map((group) => (
                <View key={group.key} style={styles.groupBlock}>
                  <Text style={[styles.groupHeader, { color: theme.textSecondary }]}>
                    {group.labelNl}
                  </Text>
                  <View style={styles.groupList}>
                    {group.sections.map((sec) => {
                      const tableCount =
                        sec.blocks.subSections.length > 0
                          ? sec.blocks.subSections.reduce((sum, sub) => sum + sub.tables.length, 0)
                          : sec.blocks.tables.filter((t) => !(t.length === 1 && t[0]?.length === 1))
                              .length;
                      return (
                        <Pressable
                          key={sec.id}
                          onPress={() => {
                            triggerSelectionHaptic();
                            router.push(`/surcofo/${sec.id}` as any);
                          }}
                          style={({ pressed }) => [
                            styles.surcofoRowCard,
                            {
                              backgroundColor: theme.surfaceElevated,
                              borderColor: theme.border,
                              opacity: pressed ? 0.84 : 1,
                            },
                          ]}
                        >
                          <View style={styles.surcofoTextWrap}>
                            <Text style={[styles.surcofoTitle, { color: theme.textPrimary }]}>
                              {sec.titleNl}
                            </Text>
                            <Text style={[styles.surcofoSub, { color: theme.textMuted }]}>
                              {tableCount} {tableCount === 1 ? "overzicht" : "overzichten"}
                            </Text>
                          </View>
                          <ChevronRight size={20} color={theme.textMuted} />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchWrap: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    paddingTop: 4,
    ...centeredContentStyle,
  },
  searchFocusRing: {
    borderRadius: RADII.inner + 3,
    padding: 3,
    marginHorizontal: -3,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: RADII.inner,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    paddingVertical: 0,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    ...centeredContentStyle,
  },
  introText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
  },
  emptyState: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 28,
  },
  storyCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  orderBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  orderBadgeText: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 14 },
  storyMeta: { flex: 1, minWidth: 0 },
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
  groupHeader: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    paddingHorizontal: 2,
  },
  groupList: { gap: 10 },
  surcofoRowCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  surcofoTextWrap: { flex: 1, minWidth: 0 },
  surcofoTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15, lineHeight: 20 },
  surcofoSub: { fontFamily: SURAYT_FONTS.latinRegular, fontSize: 12, marginTop: 2 },
});
