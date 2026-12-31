import React, { useContext } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useSuryoyeTheme } from "../../../theme/colors";
import { resolveOliveRoom } from "../../../theme/layout";
import { ExamWarningBanner } from "./ExamWarningBanner";

const FALLBACK_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export interface ExamReportLayoutProps {
  hero: React.ReactNode;
  abortReason?: string | null;
  pillarScoreCard: React.ReactNode;
  children?: React.ReactNode;
  actions: React.ReactNode;
}

/**
 * Pure scroll layout shell shared by Part 1 and Part 2 exam reports, with room above the hero for
 * the olive.
 * Keeps domain-specific hero copy, missed-word sections, and CTA buttons in
 * callers without mode or feature flags.
 * Reads the insets from context for the same reason as `ResultSummaryLayout`.
 */
export const ExamReportLayout: React.FC<ExamReportLayoutProps> = ({
  hero,
  abortReason,
  pillarScoreCard,
  children,
  actions,
}) => {
  const theme = useSuryoyeTheme();
  const { height, fontScale } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext) ?? FALLBACK_INSETS;

  return (
    <View
      testID="exam-report"
      style={[
        styles.safeArea,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <ScrollView
        testID="exam-report-scroll"
        contentContainerStyle={[
          styles.reportScroll,
          { paddingTop: resolveOliveRoom(height, fontScale) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroWrap}>{hero}</View>

        {Boolean(abortReason) && (
          <ExamWarningBanner message={abortReason as string} style={styles.reasonBox} />
        )}

        {pillarScoreCard}

        <View style={styles.reportActions}>{actions}</View>

        {children}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  reportScroll: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 40,
    alignItems: "center",
  },
  heroWrap: {
    width: "100%",
    marginBottom: 18,
  },
  reasonBox: {
    width: "100%",
    marginBottom: 16,
  },
  reportActions: {
    width: "100%",
    gap: 10,
    marginBottom: 20,
  },
});
