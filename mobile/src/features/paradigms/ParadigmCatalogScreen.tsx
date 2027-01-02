import React, { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { RotateCcw } from "lucide-react-native";
import {
  EmptyStateView,
  KeyboardScrollSpacer,
  NavRowCard,
  ScreenTopBar,
  SearchField,
  SurfaceCard,
} from "@suryoye-ui";
import {
  type ParadigmFormEntry,
  type ParadigmGroup,
  paradigmRepository,
} from "../../core/db/repositories";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { navigateBackOrReplace } from "../../engine/backNavigation";
import { cleanSertoDisplay } from "../../engine/suraytLinguistics";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../theme/typography";
import { ParadigmModal } from "./components/ParadigmModal";
import {
  formatParadigmKindNl,
  getParadigmCategoryTitleNl,
  groupParadigmsForCatalog,
  isParadigmCategory,
} from "./model/paradigmModel";
import { buildParadigmSearchIndex, searchParadigmGroups } from "./model/paradigmSearch";
import { buildParadigmWriteRoute } from "./model/paradigmWriteNavigation";

const SERTO_PREVIEW_STYLE = getSertoTextStyle("sm", false);

/**
 * Full-width searchable catalog of paradigms for one Regels -> Rijtjes category
 * (Werkwoorden, Bijvoeglijke naamwoorden, or Overige woorden).
 */
export default function ParadigmCatalogScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const { group: rawGroup } = useLocalSearchParams<{ group?: string | string[] }>();
  const groupParam = Array.isArray(rawGroup) ? rawGroup[0] : rawGroup;
  const category = isParadigmCategory(groupParam) ? groupParam : null;

  const [query, setQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<ParadigmGroup | null>(null);

  const items = useMemo<ParadigmGroup[]>(() => {
    if (!category) return [];
    const grouped = groupParadigmsForCatalog(paradigmRepository.getAllParadigmsWithForms());
    return grouped[category];
  }, [category]);

  const searchIndex = useMemo(() => buildParadigmSearchIndex(items), [items]);

  const visibleItems = useMemo<ParadigmGroup[]>(() => {
    if (!query.trim()) return items;
    return searchParadigmGroups(searchIndex, query).map((m) => m.group);
  }, [items, query, searchIndex]);

  const handleBack = useCallback(() => {
    navigateBackOrReplace(router, { pathname: "/(tabs)/dictionary", params: { section: "surcofo" } });
  }, [router]);

  const handleOpenWriteForm = useCallback(
    (form: ParadigmFormEntry) => {
      setSelectedGroup(null);
      router.push(buildParadigmWriteRoute(form));
    },
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: ParadigmGroup }) => {
      const primary = item.paradigms[0];
      const firstForm = primary?.forms[0];
      const cleanedSerto = firstForm?.suraytSerto ? cleanSertoDisplay(firstForm.suraytSerto) : "";
      const totalForms = item.paradigms.reduce((sum, p) => sum + p.forms.length, 0);
      const meta =
        category === "verbs"
          ? `${item.paradigms.length} ${item.paradigms.length === 1 ? "tijd" : "tijden"}, ${totalForms} vormen`
          : category === "other" && primary
            ? `${formatParadigmKindNl(primary.paradigm.kind)}, ${totalForms} ${totalForms === 1 ? "vorm" : "vormen"}`
            : `${totalForms} ${totalForms === 1 ? "vorm" : "vormen"}`;

      return (
        <NavRowCard
          onPress={() => {
            triggerSelectionHaptic();
            setSelectedGroup(item);
          }}
        >
          <View style={styles.rowTop}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              {primary?.paradigm.nameNl ?? ""}
            </Text>
            {cleanedSerto.length > 0 && (
              <Text style={[SERTO_PREVIEW_STYLE, styles.serto, { color: theme.textPrimary }]}>
                {padSertoText(cleanedSerto)}
              </Text>
            )}
          </View>
          {firstForm && (
            <Text style={[styles.previewLat, { color: theme.textSecondary }]}>
              {firstForm.suraytLat}
            </Text>
          )}
          <Text style={[styles.meta, { color: theme.textMuted }]}>{meta}</Text>
        </NavRowCard>
      );
    },
    [category, theme]
  );

  if (!category) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
        <ScreenTopBar title="Rijtjes" onBack={handleBack} />
        <View style={styles.emptyWrap}>
          <SurfaceCard padding="lg">
            <EmptyStateView
              variant="inline"
              message="Deze rijtjesgroep bestaat niet."
              actionLabel="Terug naar Regels"
              actionVariant="primary"
              actionHaptic="selection"
              onAction={handleBack}
            />
          </SurfaceCard>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScreenTopBar title={getParadigmCategoryTitleNl(category)} onBack={handleBack} />

      <FlatList
        data={visibleItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.searchWrap}>
            <SearchField
              value={query}
              onChangeText={setQuery}
              size="sm"
              placeholder="Zoek een rijtje of vorm..."
              clearAccessibilityLabel="Zoekveld wissen"
            />
          </View>
        }
        ListEmptyComponent={
          <SurfaceCard padding="lg" style={styles.emptyCard}>
            <EmptyStateView
              variant="inline"
              message="Geen rijtjes gevonden voor deze zoekterm."
              actionLabel={query.trim().length > 0 ? "Wis zoekopdracht" : undefined}
              actionVariant="primary"
              actionHaptic="selection"
              actionIcon={RotateCcw}
              onAction={query.trim().length > 0 ? () => setQuery("") : undefined}
            />
          </SurfaceCard>
        }
        ListFooterComponent={<KeyboardScrollSpacer />}
      />

      <ParadigmModal
        group={selectedGroup}
        candidateSentences={
          selectedGroup ? paradigmRepository.getTranslatedAudioSentences() : []
        }
        onOpenWriteForm={handleOpenWriteForm}
        onClose={() => setSelectedGroup(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  emptyWrap: {
    padding: 16,
    ...centeredContentStyle,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 10,
    ...centeredContentStyle,
  },
  searchWrap: {
    marginBottom: 4,
  },
  emptyCard: {
    marginTop: 8,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 20,
  },
  serto: {
    flexShrink: 1,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
    textAlign: "right",
  },
  previewLat: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  meta: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
});
