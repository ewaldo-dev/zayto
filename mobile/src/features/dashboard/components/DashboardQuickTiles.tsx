import { StyleSheet, Text, View } from "react-native";
import { BookOpen, CheckCircle2, Layers } from "lucide-react-native";
import { PressableScale } from "@suryoye-ui";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";
import { formatDueCountsNl } from "../../review/model/reviewDueModel";

interface DashboardQuickTilesProps {
  wordDueCount: number;
  scriptDueCount: number;
  hasReviewActivity: boolean;
  dictionaryWordCount: number;
  onOpenReview: () => void;
  onOpenDictionary: () => void;
}

/** Two-column shortcuts to practice and the dictionary. */
export function DashboardQuickTiles({
  wordDueCount,
  scriptDueCount,
  hasReviewActivity,
  dictionaryWordCount,
  onOpenReview,
  onOpenDictionary,
}: DashboardQuickTilesProps) {
  const theme = useSuryoyeTheme();
  const totalDueCount = wordDueCount + scriptDueCount;
  const totalWordsLabel =
    dictionaryWordCount > 0 ? dictionaryWordCount.toLocaleString("nl-NL") : null;

  return (
    <View style={styles.bentoRow}>
      <PressableScale
        onPress={onOpenReview}
        accessibilityRole="button"
        borderRadius={16}
        showPressTint
        activeScale={0.97}
        style={[
          styles.bentoTile,
          {
            backgroundColor: hasReviewActivity ? theme.oliveSoft : theme.surfaceElevated,
            borderColor: hasReviewActivity ? theme.olive : theme.border,
          },
        ]}
      >
        <View
          style={[
            styles.bentoIconWrap,
            { backgroundColor: hasReviewActivity ? theme.olive : theme.surface },
          ]}
        >
          {!hasReviewActivity || totalDueCount > 0 ? (
            <Layers size={18} color={!hasReviewActivity ? theme.textMuted : theme.onOlive} />
          ) : (
            <CheckCircle2 size={18} color={theme.onOlive} />
          )}
        </View>

        {hasReviewActivity && (
          <Text style={[styles.bentoMetric, { color: theme.textPrimary }]}>
            {totalDueCount > 0 ? totalDueCount : "Klaar"}
          </Text>
        )}
        <Text style={[styles.bentoTitle, { color: theme.textPrimary }]}>Oefenen</Text>
        <Text style={[styles.bentoSub, { color: theme.textSecondary }]}>
          {totalDueCount > 0
            ? formatDueCountsNl(wordDueCount, scriptDueCount)
            : hasReviewActivity
              ? "Alles bijgewerkt"
              : "Beschikbaar na les 1"}
        </Text>
      </PressableScale>

      <PressableScale
        onPress={onOpenDictionary}
        accessibilityRole="button"
        borderRadius={16}
        showPressTint
        activeScale={0.97}
        style={[
          styles.bentoTile,
          {
            backgroundColor: theme.goldSoft,
            borderColor: theme.goldBorder,
          },
        ]}
      >
        <View style={[styles.bentoIconWrap, { backgroundColor: theme.saffron }]}>
          <BookOpen size={18} color={theme.onSaffron} />
        </View>

        {totalWordsLabel && (
          <Text style={[styles.bentoMetric, { color: theme.textPrimary }]}>{totalWordsLabel}</Text>
        )}
        <Text style={[styles.bentoTitle, { color: theme.textPrimary }]}>Woordenboek</Text>
        <Text style={[styles.bentoSub, { color: theme.textSecondary }]}>Zoek & luister</Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  bentoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  bentoTile: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
  },
  bentoIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  bentoMetric: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    marginBottom: 2,
  },
  bentoTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  bentoSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 2,
  },
});
