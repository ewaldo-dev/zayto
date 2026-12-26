import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { CheckCircle2, XCircle } from "lucide-react-native";
import { SmoothProgressBar } from "../../../components/suryoye-ui/SmoothProgressBar";
import { useSuryoyeTheme } from "../../../theme/colors";
import { SURAYT_FONTS } from "../../../theme/typography";

export interface ExamPillarScoreItem {
  pillar: string;
  label: string;
  correct: number;
  total: number;
  pct: number;
  passed: boolean;
}

export interface PillarScoreCardProps {
  sectionLabel: string;
  pillarScores: readonly ExamPillarScoreItem[];
  headerSummary?: {
    label: string;
    value: string;
    passed: boolean;
  };
}

/**
 * Conjunctive skill-pillar score card shared by Part 1 and Part 2 exam reports.
 * Always pairs color with pass/fail icons (WCAG 1.4.1) and omits progress bars
 * and icons when a pillar has `total === 0` ("Niet getoetst").
 */
export const PillarScoreCard: React.FC<PillarScoreCardProps> = ({
  sectionLabel,
  pillarScores,
  headerSummary,
}) => {
  const theme = useSuryoyeTheme();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
      ]}
    >
      {headerSummary && (
        <View style={[styles.summaryHeader, { borderBottomColor: theme.border }]}>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
            {headerSummary.label}
          </Text>
          <Text
            style={[
              styles.summaryValue,
              { color: headerSummary.passed ? theme.oliveText : theme.primaryText },
            ]}
          >
            {headerSummary.value}
          </Text>
        </View>
      )}

      <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>{sectionLabel}</Text>

      {pillarScores.map((p, idx) => {
        const isLast = idx === pillarScores.length - 1;
        const isTested = p.total > 0;
        const rowA11yLabel = isTested
          ? `${p.label}: ${p.pct}%, ${p.correct} van ${p.total} goed, ${p.passed ? "gehaald" : "niet gehaald"}`
          : `${p.label}: Niet getoetst`;

        return (
          <View
            key={p.pillar}
            accessible
            accessibilityLabel={rowA11yLabel}
            style={[styles.pillarRow, isLast && styles.pillarRowLast]}
          >
            <View style={styles.pillarHeader}>
              <Text style={[styles.pillarName, { color: theme.textPrimary }]}>{p.label}</Text>
              <View style={styles.pillarRight}>
                {isTested ? (
                  <>
                    <Text
                      style={[
                        styles.pillarPct,
                        { color: p.passed ? theme.oliveText : theme.errorText },
                      ]}
                    >
                      {p.pct}% ({p.correct}/{p.total})
                    </Text>
                    {p.passed ? (
                      <CheckCircle2 size={16} color={theme.oliveText} />
                    ) : (
                      <XCircle size={16} color={theme.errorText} />
                    )}
                  </>
                ) : (
                  <Text style={[styles.untestedText, { color: theme.textMuted }]}>
                    Niet getoetst
                  </Text>
                )}
              </View>
            </View>

            {isTested && (
              <SmoothProgressBar
                fullWidth
                progressPct={Math.max(4, p.pct)}
                trackColor={theme.surface}
                fillColor={p.passed ? theme.olive : theme.error}
                height={6}
              />
            )}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  summaryHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    columnGap: 10,
    rowGap: 4,
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  summaryLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  summaryValue: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
    fontVariant: ["tabular-nums"],
  },
  sectionLabel: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 11,
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  pillarRow: {
    marginBottom: 12,
  },
  pillarRowLast: {
    marginBottom: 0,
  },
  pillarHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    columnGap: 8,
    rowGap: 4,
    marginBottom: 6,
  },
  pillarName: {
    flex: 1,
    minWidth: 0,
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  pillarRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  pillarPct: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  untestedText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
