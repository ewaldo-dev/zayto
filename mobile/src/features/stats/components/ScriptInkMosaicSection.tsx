import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { ArrowRight, ChevronRight } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { ScriptMasteryBreakdown } from "../../../core/db/repositories";
import { useSuryoyeTheme } from "../../../theme/colors";
import { padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { formatVowelCarrierSerto } from "../../alphabet/engine/alphabetQuiz";
import { formatWeakItemsButtonLabel, InkMosaicGroup, InkMosaicItem } from "../model/statsModel";

interface ScriptInkMosaicSectionProps {
  mastery: ScriptMasteryBreakdown;
  groups: readonly InkMosaicGroup[];
  lessonsDone?: number;
  lessonsTotal?: number;
  shortcutMode?: boolean;
  onPracticeWeakAll: () => void;
  onPracticeSingleWeak: (itemId: string) => void;
  onOpenAlphabet: () => void;
  onOpenAlphabetPractice: () => void;
}

const COLS = 11;
const STONE_W = 18;
const STONE_H = 12;
const GAP_X = 6;
const GAP_Y = 6;
const PAD = 2;
const VIEW_W = COLS * STONE_W + (COLS - 1) * GAP_X + PAD * 2;

const MosaicGroupRow: React.FC<{ group: InkMosaicGroup }> = ({ group }) => {
  const theme = useSuryoyeTheme();
  const rows = Math.max(1, Math.ceil(group.items.length / COLS));
  const viewH = rows * STONE_H + (rows - 1) * GAP_Y + PAD * 2;

  const getStoneFill = (item: InkMosaicItem): string => {
    if (item.inkState === "mastered") return theme.olive;
    if (item.inkState === "learning") return theme.saffronIndicator;
    return theme.surface;
  };

  const getStoneStroke = (item: InkMosaicItem): string => {
    if (item.needsAttention) return theme.primary;
    if (item.inkState === "new") return theme.border;
    return "transparent";
  };

  return (
    <View style={styles.groupBlock}>
      <View style={styles.groupHeader}>
        <Text style={[styles.groupLabel, { color: theme.textPrimary }]}>{group.labelNl}</Text>
        <Text style={[styles.groupCount, { color: theme.textSecondary }]}>
          {group.learned}/{group.total} geleerd
        </Text>
      </View>

      <View style={{ width: "100%", aspectRatio: VIEW_W / viewH }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${viewH}`}>
          {group.items.map((item, idx) => {
            const col = idx % COLS;
            const row = Math.floor(idx / COLS);
            const x = PAD + col * (STONE_W + GAP_X);
            const y = PAD + row * (STONE_H + GAP_Y);
            return (
              <Rect
                key={item.id}
                x={x}
                y={y}
                width={STONE_W}
                height={STONE_H}
                rx={4}
                fill={getStoneFill(item)}
                stroke={getStoneStroke(item)}
                strokeWidth={item.needsAttention ? 2 : 1}
              />
            );
          })}
        </Svg>
      </View>
    </View>
  );
};

export const ScriptInkMosaicSection: React.FC<ScriptInkMosaicSectionProps> = ({
  mastery,
  groups,
  lessonsDone,
  lessonsTotal,
  shortcutMode = false,
  onPracticeWeakAll,
  onPracticeSingleWeak,
  onOpenAlphabet,
  onOpenAlphabetPractice,
}) => {
  const theme = useSuryoyeTheme();
  const weakItemsById = new Map<string, InkMosaicItem>();
  for (const g of groups) {
    for (const item of g.items) {
      if (item.needsAttention) weakItemsById.set(item.id, item);
    }
  }
  const hasWeakItems = mastery.weakItems.length > 0;

  return (
    <View style={styles.container}>
      {shortcutMode ? (
        <View style={styles.shortcutHeader}>
          <Text style={[styles.shortcutIntro, { color: theme.textSecondary }]}>
            Je hebt het schrift aangetoond via de plaatsingstoets.
          </Text>
          <Pressable
            onPress={onOpenAlphabetPractice}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.alphabetLink,
              styles.shortcutAction,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.alphabetLinkText, { color: theme.primaryText }]}>
              Alfabet oefenen
            </Text>
            <ChevronRight size={15} color={theme.primaryText} />
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.headerRow}>
            <Text style={[styles.subInfo, { color: theme.textSecondary }]}>
              {lessonsTotal && lessonsTotal > 0
                ? `${lessonsDone ?? 0}/${lessonsTotal} schriftlessen afgerond`
                : `Overzicht van alle ${mastery.totalItems} tekens`}
            </Text>
            <Pressable
              onPress={onOpenAlphabet}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Open alfabetoverzicht, ${mastery.learnedTotal} van ${mastery.totalItems} tekens geleerd, ${mastery.masteredTotal} beheerst`}
              style={styles.alphabetLink}
            >
              <Text style={[styles.alphabetLinkText, { color: theme.primaryText }]}>
                Open alfabet
              </Text>
              <ChevronRight size={15} color={theme.primaryText} />
            </Pressable>
          </View>
          <View style={styles.metricsRow}>
            <Text style={[styles.metricText, { color: theme.textSecondary }]}>
              Geleerd {mastery.learnedTotal}/{mastery.totalItems}
            </Text>
            <Text style={[styles.metricText, { color: theme.oliveText }]}>
              Beheerst {mastery.masteredTotal}/{mastery.totalItems}
            </Text>
          </View>

          <View style={styles.groupsWrap}>
            {groups.map((group) => (
              <MosaicGroupRow key={group.key} group={group} />
            ))}
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: theme.olive }]} />
              <Text style={[styles.legendText, { color: theme.textSecondary }]}>Beheerst</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: theme.saffronIndicator }]} />
              <Text style={[styles.legendText, { color: theme.textSecondary }]}>Aan het leren</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendSwatch,
                  { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
                ]}
              />
              <Text style={[styles.legendText, { color: theme.textSecondary }]}>Nieuw</Text>
            </View>
            {hasWeakItems && (
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendSwatch,
                    {
                      backgroundColor: theme.saffronIndicator,
                      borderWidth: 1.8,
                      borderColor: theme.primary,
                    },
                  ]}
                />
                <Text style={[styles.legendText, { color: theme.textSecondary }]}>Herhalen</Text>
              </View>
            )}
          </View>
        </>
      )}

      {hasWeakItems && (
        <View style={[styles.weakSection, { borderTopColor: theme.border }]}>
          <View style={styles.weakHeader}>
            <Text style={[styles.weakTitle, { color: theme.textPrimary }]}>
              {shortcutMode ? "Zwakke tekens" : "Even herhalen"}
            </Text>
            <Text style={[styles.weakHint, { color: theme.textMuted }]}>
              Tik op een teken om direct te oefenen
            </Text>
          </View>

          <View style={styles.weakTilesRow}>
            {mastery.weakItems.map((item) => {
              const displaySerto =
                item.kind === "vowel" ? formatVowelCarrierSerto(item.serto) : item.serto;
              const ratio = weakItemsById.get(item.id)?.masteryRatio ?? 0.35;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onPracticeSingleWeak(item.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Oefen teken ${item.nameLat} (${item.sound})`}
                  style={({ pressed }) => [
                    styles.weakTile,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.weakSerto, { color: theme.primaryText }]}>
                    {padSertoText(displaySerto)}
                  </Text>
                  <Text style={[styles.weakSound, { color: theme.textSecondary }]}>
                    {item.sound}
                  </Text>
                  <View style={[styles.tileTrack, { backgroundColor: theme.border }]}>
                    <View
                      style={[
                        styles.tileFill,
                        {
                          width: `${Math.round(ratio * 100)}%`,
                          backgroundColor: theme.saffronIndicator,
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onPracticeWeakAll();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.practiceBtn,
              { backgroundColor: theme.primarySoft, opacity: pressed ? 0.82 : 1 },
            ]}
          >
            <Text style={[styles.practiceBtnText, { color: theme.primaryText }]}>
              {formatWeakItemsButtonLabel(mastery.weakItems.length)}
            </Text>
            <ArrowRight size={15} color={theme.primaryText} />
          </Pressable>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  shortcutHeader: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 10,
  },
  shortcutIntro: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 19,
    alignSelf: "stretch",
  },
  shortcutAction: {
    minHeight: 40,
    justifyContent: "center",
  },
  subInfo: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    flexShrink: 1,
  },
  metricsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
  },
  metricText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  alphabetLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
  },
  alphabetLinkText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  groupsWrap: {
    gap: 10,
  },
  groupBlock: {
    gap: 5,
  },
  groupHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  groupLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
  },
  groupCount: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingTop: 2,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
  },
  weakSection: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  weakHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 8,
  },
  weakTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  weakHint: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    flexShrink: 1,
    textAlign: "right",
  },
  weakTilesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  weakTile: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 7,
    alignItems: "center",
    minWidth: 54,
  },
  weakSerto: {
    fontFamily: SURAYT_FONTS.sertoRegular,
    fontSize: 22,
    lineHeight: 34,
    paddingHorizontal: 4,
    includeFontPadding: true,
    writingDirection: "rtl",
  },
  weakSound: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    marginBottom: 5,
  },
  tileTrack: {
    width: "100%",
    height: 3,
    borderRadius: 2,
    overflow: "hidden",
  },
  tileFill: {
    height: "100%",
    borderRadius: 2,
  },
  practiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  practiceBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
});
