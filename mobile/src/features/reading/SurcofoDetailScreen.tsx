import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, ChevronRight, HelpCircle } from "lucide-react-native";
import { EmptyStateView } from "../../components/suryoye-ui/EmptyStateView";
import { ScreenTopBar } from "../../components/suryoye-ui/ScreenTopBar";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { GrammarSectionItem, studyContentRepository } from "../../core/db/repositories";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { MixedScriptText } from "../../components/typography/MixedScriptText";
import { StudyTableCard } from "./components/StudyTableCard";
import { cleanSurcofoHeading, getSurcofoQuickSummary } from "./model/surcofoDisplayModel";

interface AbbreviationEntry {
  code: string;
  meaningNl: string;
}

const GRAMMAR_ABBREVIATIONS: AbbreviationEntry[] = [
  { code: "ev.", meaningNl: "Enkelvoud (een persoon of ding)" },
  { code: "mv.", meaningNl: "Meervoud (meerdere personen of dingen)" },
  { code: "m.", meaningNl: "Mannelijk woordgeslacht" },
  { code: "vr.", meaningNl: "Vrouwelijk woordgeslacht" },
  { code: "aC", meaningNl: "Meervoudslidwoord voor een medeklinker (C = eerste medeklinker)" },
  {
    code: "1. / 2. / 3.",
    meaningNl: "Eerste (ik/wij), tweede (jij/jullie) of derde persoon (hij/zij)",
  },
];

/**
 * Dedicated full-width Surcofo grammar reference screen matching ReadingDetailScreen.
 * Provides sub-section jump chips, an interactive abbreviation legend, flat BiDi tables,
 * and previous/next section navigation.
 */
export default function SurcofoDetailScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sectionOffsets = useRef<Record<string, number>>({});
  const [prevId, setPrevId] = useState<string | undefined>(id);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [selectedAbbr, setSelectedAbbr] = useState<string | null>(null);

  if (id !== prevId) {
    setPrevId(id);
    setActiveSubId(null);
    setSelectedAbbr(null);
  }

  useEffect(() => {
    sectionOffsets.current = {};
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [id]);

  const allSections = useMemo<GrammarSectionItem[]>(
    () => studyContentRepository.getSurcofoSections(),
    []
  );

  const currentIdx = useMemo(() => allSections.findIndex((s) => s.id === id), [allSections, id]);

  const section = useMemo<GrammarSectionItem | null>(() => {
    if (currentIdx >= 0) return allSections[currentIdx];
    return id ? studyContentRepository.getGrammarSectionById(id) : null;
  }, [allSections, currentIdx, id]);

  const prevSection = currentIdx > 0 ? allSections[currentIdx - 1] : null;
  const nextSection =
    currentIdx >= 0 && currentIdx < allSections.length - 1 ? allSections[currentIdx + 1] : null;

  const handleBack = () => {
    navigateBackOrReplace(router, {
      pathname: "/(tabs)/dictionary",
      params: { section: "surcofo" },
    });
  };

  if (!section) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={["top", "bottom"]}
      >
        <EmptyStateView message="Grammaticasectie niet gevonden." onAction={handleBack} />
      </SafeAreaView>
    );
  }

  const subSections =
    section.blocks.subSections.length > 0
      ? section.blocks.subSections
      : [
          {
            id: "sub_1",
            title: section.titleNl,
            sourceRef: null,
            paragraphs: section.blocks.paragraphs,
            tables: section.blocks.tables,
            items: [
              ...section.blocks.paragraphs.map((text) => ({ kind: "paragraph" as const, text })),
              ...section.blocks.tables.map((rows) => ({ kind: "table" as const, rows })),
            ],
          },
        ];

  const activeAbbrEntry = GRAMMAR_ABBREVIATIONS.find((a) => a.code === selectedAbbr) ?? null;
  const quickSummary = getSurcofoQuickSummary(section.sourceSection);
  const subSourceRefs = subSections
    .map((sub) => sub.sourceRef)
    .filter((ref): ref is string => Boolean(ref));

  const handleJumpTo = (subId: string) => {
    triggerSelectionHaptic();
    setActiveSubId(subId);
    const y = sectionOffsets.current[subId];
    if (typeof y === "number") {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScreenTopBar
        centered
        kicker="GRAMMATICA (SURCOFO)"
        title={section.titleNl}
        onBack={handleBack}
      />

      {subSections.length > 1 && (
        <View style={[styles.jumpBarWrap, { borderBottomColor: theme.border }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.jumpBarContent}
          >
            {subSections.map((sub, idx) => {
              const isActive = (activeSubId ?? subSections[0]?.id) === sub.id;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => handleJumpTo(sub.id)}
                  style={[
                    styles.jumpChip,
                    {
                      backgroundColor: isActive ? theme.primary : theme.surfaceElevated,
                      borderColor: isActive ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.jumpChipText,
                      { color: isActive ? theme.onPrimary : theme.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {cleanSurcofoHeading(sub.title) || `Onderdeel ${idx + 1}`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 40) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {quickSummary && (
          <View
            style={[
              styles.summaryCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.summaryKicker, { color: theme.primaryText }]}>IN HET KORT</Text>
            <Text style={[styles.summaryText, { color: theme.textPrimary }]}>
              {quickSummary.summaryNl}
            </Text>
            <View style={[styles.exampleBox, { backgroundColor: theme.surface }]}>
              <Text style={[styles.exampleSerto, { color: theme.textPrimary }]}>
                {padSertoText(quickSummary.exampleSerto)}
              </Text>
              <Text style={[styles.exampleLat, { color: theme.primaryText }]}>
                {quickSummary.exampleLat}
              </Text>
              <Text style={[styles.exampleNl, { color: theme.textSecondary }]}>
                {quickSummary.exampleNl}
              </Text>
            </View>
          </View>
        )}

        {/* Interactive legend for common linguistic abbreviations */}
        <View
          style={[
            styles.legendBox,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
          ]}
        >
          <View style={styles.legendHeader}>
            <HelpCircle size={14} color={theme.textSecondary} />
            <Text style={[styles.legendLabel, { color: theme.textSecondary }]}>
              Afkortingen (tik voor uitleg)
            </Text>
          </View>
          <View style={styles.abbrRow}>
            {GRAMMAR_ABBREVIATIONS.map((item) => {
              const active = selectedAbbr === item.code;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedAbbr(active ? null : item.code);
                  }}
                  style={[
                    styles.abbrPill,
                    {
                      backgroundColor: active ? theme.primarySoft : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.abbrPillText,
                      { color: active ? theme.primaryText : theme.textPrimary },
                    ]}
                  >
                    {item.code}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {activeAbbrEntry && (
            <Text style={[styles.abbrMeaning, { color: theme.textPrimary }]}>
              {activeAbbrEntry.code}: {activeAbbrEntry.meaningNl}
            </Text>
          )}
        </View>

        {subSections.map((sub, subIdx) => (
          <View
            key={sub.id}
            onLayout={(e) => {
              sectionOffsets.current[sub.id] = e.nativeEvent.layout.y;
            }}
            style={styles.subSectionBlock}
          >
            {Boolean(cleanSurcofoHeading(sub.title)) && (
              <View style={styles.subHeaderRow}>
                <Text style={[styles.subTitle, { color: theme.textPrimary }]}>
                  {cleanSurcofoHeading(sub.title)}
                </Text>
              </View>
            )}

            {sub.items.map((item, itemIdx) =>
              item.kind === "paragraph" ? (
                <View key={`${sub.id}_item_${itemIdx}`} style={styles.paraWrap}>
                  <MixedScriptText
                    text={item.text}
                    fontSize={14}
                    lineHeight={21}
                    color={theme.textPrimary}
                  />
                </View>
              ) : (
                <StudyTableCard
                  key={`${sub.id}_item_${itemIdx}`}
                  table={item.rows}
                  tableKey={`${section.id}_${subIdx}_t_${itemIdx}`}
                  variant="flat"
                />
              )
            )}
          </View>
        ))}

        <Text style={[styles.footnote, { color: theme.textMuted }]}>
          Bronverwijzing: Surayt naslagwerk ({section.sourceSection}
          {subSourceRefs.length > 0 ? `, ${subSourceRefs.join(", ")}` : ""})
        </Text>

        {(prevSection || nextSection) && (
          <View style={[styles.pagerRow, { borderTopColor: theme.border }]}>
            {prevSection ? (
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  router.replace({ pathname: "/surcofo/[id]", params: { id: prevSection.id } });
                }}
                style={[
                  styles.pagerBtn,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                <ChevronLeft size={16} color={theme.primaryText} />
                <View style={styles.pagerTextWrap}>
                  <Text style={[styles.pagerKicker, { color: theme.textMuted }]}>Vorige</Text>
                  <Text style={[styles.pagerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                    {prevSection.titleNl}
                  </Text>
                </View>
              </Pressable>
            ) : (
              <View style={styles.pagerSpacer} />
            )}

            {nextSection ? (
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  router.replace({ pathname: "/surcofo/[id]", params: { id: nextSection.id } });
                }}
                style={[
                  styles.pagerBtn,
                  styles.pagerBtnRight,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}
              >
                <View style={[styles.pagerTextWrap, styles.pagerTextRight]}>
                  <Text style={[styles.pagerKicker, { color: theme.textMuted }]}>Volgende</Text>
                  <Text style={[styles.pagerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                    {nextSection.titleNl}
                  </Text>
                </View>
                <ChevronRight size={16} color={theme.primaryText} />
              </Pressable>
            ) : (
              <View style={styles.pagerSpacer} />
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  jumpBarWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  jumpBarContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  jumpChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    maxWidth: 220,
  },
  jumpChipText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 18,
  },
  summaryCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  summaryKicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
    letterSpacing: 0.9,
  },
  summaryText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  exampleBox: {
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  exampleSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 20,
    lineHeight: 32,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  exampleLat: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  exampleNl: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  legendBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  legendHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  abbrRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  abbrPill: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  abbrPillText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  abbrMeaning: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  subSectionBlock: {
    gap: 8,
  },
  subHeaderRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  subTitle: {
    flex: 1,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    lineHeight: 22,
  },
  paraWrap: {
    marginTop: 2,
  },
  footnote: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 4,
  },
  pagerRow: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pagerBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  pagerBtnRight: {
    justifyContent: "flex-end",
  },
  pagerTextWrap: {
    flex: 1,
  },
  pagerTextRight: {
    alignItems: "flex-end",
  },
  pagerKicker: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 10,
  },
  pagerTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    marginTop: 1,
  },
  pagerSpacer: {
    flex: 1,
  },
});
