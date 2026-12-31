import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Flame, Target, type LucideIcon } from "lucide-react-native";
import { useSuryoyeTheme } from "@/theme/colors";
import { centeredContentStyle } from "@/theme/layout";
import { SURAYT_FONTS } from "@/theme/typography";

export interface ResultStatusLines {
  /** Today counts for the streak. */
  activeToday?: string;
  dailyGoal?: { text: string; reached: boolean };
}

export interface ResultSummaryLayoutProps {
  hero: React.ReactNode;
  stats?: React.ReactNode;
  progress?: React.ReactNode;
  statusLines?: ResultStatusLines;
  actions: React.ReactNode;
  embedded?: boolean;
  testID?: string;
}

interface StatusLineProps {
  icon: LucideIcon;
  text: string;
  reached: boolean;
}

function StatusLine({ icon: Icon, text, reached }: StatusLineProps) {
  const theme = useSuryoyeTheme();
  return (
    <View style={styles.statusRow}>
      <Icon size={14} color={reached ? theme.oliveText : theme.saffronText} strokeWidth={2.2} />
      <Text style={[styles.statusText, { color: theme.textSecondary }]}>{text}</Text>
    </View>
  );
}

/**
 * Shared pure UI layout for post-session summary screens (lesson, script lesson,
 * alphabet practice, review, exam gate, chapter story, and embedded sheet confirmations).
 * Provides consistent SafeArea insets, 320dp/tablet width centering, optional status
 * lines for the active day and the daily goal, and bottom CTA stack.
 */
export const ResultSummaryLayout: React.FC<ResultSummaryLayoutProps> = ({
  hero,
  stats,
  progress,
  statusLines,
  actions,
  embedded = false,
  testID,
}) => {
  const theme = useSuryoyeTheme();

  const innerContent = (
    <>
      {hero}
      {stats ? <View style={styles.statsWrap}>{stats}</View> : null}
      {progress ? <View style={styles.progressWrap}>{progress}</View> : null}
      {statusLines?.activeToday || statusLines?.dailyGoal ? (
        <View style={styles.statusWrap}>
          {statusLines.activeToday ? (
            <StatusLine icon={Flame} text={statusLines.activeToday} reached />
          ) : null}
          {statusLines.dailyGoal ? <StatusLine icon={Target} {...statusLines.dailyGoal} /> : null}
        </View>
      ) : null}
      <View style={styles.actionsWrap}>{actions}</View>
    </>
  );

  if (embedded) {
    return (
      <View testID={testID} style={styles.embeddedWrap}>
        {innerContent}
      </View>
    );
  }

  return (
    <SafeAreaView
      testID={testID}
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={[styles.scrollContent, centeredContentStyle]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.body}>{innerContent}</View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  embeddedWrap: {
    width: "100%",
    alignItems: "center",
    paddingVertical: 12,
    gap: 16,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  body: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    alignItems: "center",
    gap: 16,
  },
  statsWrap: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
  },
  progressWrap: {
    width: "100%",
    gap: 10,
  },
  statusWrap: {
    width: "100%",
    gap: 6,
  },
  statusRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  statusText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 12,
    lineHeight: 16,
    flexShrink: 1,
    textAlign: "center",
  },
  actionsWrap: {
    width: "100%",
    gap: 10,
    marginTop: 4,
  },
});
