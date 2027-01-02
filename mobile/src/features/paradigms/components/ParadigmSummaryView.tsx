import React from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Check, Layers, Leaf, RotateCcw } from "lucide-react-native";
import {
  GoalProgressCard,
  OliveCelebration,
  ResultHero,
  ResultSummaryLayout,
  SmoothProgressBar,
  StatusLine,
  SurfaceCard,
  SuryoyeButton,
} from "@suryoye-ui";
import type { ParadigmEntry } from "../../../core/db/repositories/ParadigmRepository";
import { formatActiveTodayNl } from "../../../core/progress/dayStatusModel";
import { formatDailyGoalProgressNl } from "../../../core/progress/goalGradientModel";
import { cleanLatinDisplay, cleanSertoDisplay } from "../../../engine/suraytLinguistics";
import { useAppStore } from "../../../store/useAppStore";
import { useSuryoyeTheme } from "../../../theme/colors";
import { TABULAR_NUMS } from "../../../theme/tokens";
import { getSertoTextStyle, padSertoText, SURAYT_FONTS } from "../../../theme/typography";
import { useSessionCelebration } from "../../post-session/hooks/useSessionCelebration";
import { buildSummaryStatusLines } from "../../post-session/summaryStatusLines";
import { formatParadigmTenseNl } from "../model/paradigmModel";
import type { ParadigmResult, ParadigmResultForm } from "../model/paradigmResultModel";

const SERTO_STYLE = getSertoTextStyle("md", false);

interface ParadigmSummaryViewProps {
  entry: ParadigmEntry;
  result: ParadigmResult;
  nextReviewNl: string | null;
  isEarned: boolean;
  sessionXp: number;
  showSerto: boolean;
  onDone: () => void;
}

/** The result of a paradigm lesson: the day first, then the paradigm itself to look back on. */
export const ParadigmSummaryView: React.FC<ParadigmSummaryViewProps> = ({
  entry,
  result,
  nextReviewNl,
  isEarned,
  sessionXp,
  showSerto,
  onDone,
}) => {
  const theme = useSuryoyeTheme();
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const activeToday = useAppStore(formatActiveTodayNl);
  const daily = formatDailyGoalProgressNl(todayXp, dailyGoalXp);
  const { olive, fromPct } = useSessionCelebration({ sessionXp });
  const { nameNl, tense } = entry.paradigm;
  const tenseNl = formatParadigmTenseNl(tense);
  const total = result.forms.length;

  const statusLines = buildSummaryStatusLines(activeToday);
  if (nextReviewNl) statusLines.unshift({ icon: Layers, text: nextReviewNl, reached: true });

  return (
    <ResultSummaryLayout
      testID="paradigm-practice-summary"
      hero={
        <ResultHero
          icon={
            isEarned ? <OliveCelebration {...olive} /> : <Leaf size={38} color={theme.oliveText} />
          }
          title={isEarned ? "Rijtje geoefend!" : "Rijtje afgerond"}
          subtitle={tenseNl ? `${nameNl}, ${tenseNl.toLowerCase()}` : nameNl}
          size="lg"
        />
      }
      progress={
        <>
          <View style={styles.statusLines}>
            {statusLines.map((line) => (
              <StatusLine key={line.text} {...line} />
            ))}
          </View>
          <GoalProgressCard
            title="Dagdoel"
            meta={`+${sessionXp} XP, ${daily.metaNl}`}
            progressPct={daily.pct}
            fromPct={fromPct}
            hint={daily.hintNl}
            tone={daily.reached ? "olive" : "saffron"}
          />
        </>
      }
      actions={
        <SuryoyeButton
          testID="paradigm-summary-done-btn"
          label={isEarned ? "Ga zo door" : "Ik blijf oefenen"}
          variant="primary"
          onPress={onDone}
        />
      }
      details={
        <SurfaceCard tone="elevated" padding="md">
          <View style={styles.formsCard}>
            <View style={styles.formsHeader}>
              <Text style={[styles.formsTitle, { color: theme.textPrimary }]}>Jouw rijtje</Text>
              <Text style={[styles.formsCount, { color: theme.oliveText }]}>
                {result.knownCount} van {total} goed
              </Text>
            </View>
            <SmoothProgressBar
              fullWidth
              accessibilityLabel="Vormen die je kent"
              progressPct={(result.knownCount / total) * 100}
              fromPct={(result.previousKnownCount / total) * 100}
              trackColor={theme.borderStrong}
              fillColor={theme.oliveIndicator}
              height={8}
            />
            <View style={styles.grid}>
              {result.forms.map((item) => (
                <ResultFormCell key={item.form.person} item={item} showSerto={showSerto} />
              ))}
            </View>
          </View>
        </SurfaceCard>
      }
    />
  );
};

const ResultFormCell: React.FC<{ item: ParadigmResultForm; showSerto: boolean }> = ({
  item: { form, labelNl, isKnown },
  showSerto,
}) => {
  const theme = useSuryoyeTheme();
  const { fontScale } = useWindowDimensions();
  const latin = cleanLatinDisplay(form.suraytLat);
  const Icon = isKnown ? Check : RotateCcw;
  return (
    <View
      accessible
      accessibilityLabel={`${labelNl}: ${latin}. ${isKnown ? "Goed" : "Nog oefenen"}`}
      // Two columns no longer fit once the text is enlarged
      style={[styles.cell, { width: fontScale > 1.3 ? "100%" : "50%" }]}
    >
      <View
        style={[
          styles.mark,
          { backgroundColor: isKnown ? theme.oliveSoft : theme.goldSoft },
        ]}
      >
        <Icon
          size={13}
          strokeWidth={2.8}
          color={isKnown ? theme.oliveText : theme.saffronText}
        />
      </View>
      <View style={styles.cellText}>
        {showSerto && (
          <Text style={[SERTO_STYLE, styles.serto, { color: theme.textPrimary }]}>
            {padSertoText(cleanSertoDisplay(form.suraytSerto))}
          </Text>
        )}
        <Text style={[styles.latin, { color: theme.textPrimary }]}>{latin}</Text>
        <Text style={[styles.label, { color: theme.textSecondary }]}>{labelNl}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  statusLines: {
    gap: 6,
    marginBottom: 6,
  },
  formsCard: {
    gap: 12,
  },
  formsHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    columnGap: 8,
  },
  formsTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 16,
    flexShrink: 1,
  },
  formsCount: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
    fontVariant: [...TABULAR_NUMS],
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 14,
    marginTop: 4,
  },
  cell: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingRight: 8,
  },
  mark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  cellText: {
    flex: 1,
    minWidth: 0,
  },
  serto: {
    textAlign: "left",
    // The Serto style pads its text, which would push it out of line with the Latin below
    marginLeft: -6,
  },
  latin: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
    lineHeight: 21,
  },
  label: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    lineHeight: 17,
  },
});
