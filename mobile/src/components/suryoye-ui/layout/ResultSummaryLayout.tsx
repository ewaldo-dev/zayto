import React, { useContext } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useSuryoyeTheme } from "@/theme/colors";
import { centeredContentStyle, resolveOliveRoom } from "@/theme/layout";
import { clampProgressPct, SmoothProgressBar } from "../display/SmoothProgressBar";
import { StatusLine, type StatusLineProps } from "../display/StatusLine";

const FALLBACK_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export interface ResultSummaryLayoutProps {
  hero: React.ReactNode;
  stats?: React.ReactNode;
  progress?: React.ReactNode;
  statusLines?: readonly StatusLineProps[];
  actions: React.ReactNode;
  embedded?: boolean;
  /** Bar at the top while more screens follow, such as after the first lesson. */
  flowProgressPct?: number;
  testID?: string;
}

/**
 * Shared pure UI layout for post-session summary screens (lesson, script lesson,
 * alphabet practice, review, exam gate, chapter story, and embedded sheet confirmations).
 * Provides consistent SafeArea insets, 320dp/tablet width centering, room above the hero
 * for the olive, optional status lines, and bottom CTA stack.
 * Reads the insets from context: a native `SafeAreaView` adds its padding a few frames after it
 * mounts, so the whole summary would jump down while the olive already moves.
 */
export const ResultSummaryLayout: React.FC<ResultSummaryLayoutProps> = ({
  hero,
  stats,
  progress,
  statusLines = [],
  actions,
  embedded = false,
  flowProgressPct,
  testID,
}) => {
  const theme = useSuryoyeTheme();
  const { height, fontScale } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext) ?? FALLBACK_INSETS;

  const innerContent = (
    <>
      {hero}
      {stats ? <View style={styles.statsWrap}>{stats}</View> : null}
      {progress ? <View style={styles.progressWrap}>{progress}</View> : null}
      {statusLines.length > 0 ? (
        <View style={styles.statusWrap}>
          {statusLines.map((line) => (
            <StatusLine key={line.text} {...line} />
          ))}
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
    <View
      testID={testID}
      style={[
        styles.safe,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {flowProgressPct === undefined ? null : (
        <View style={styles.flowProgress}>
          <SmoothProgressBar
            fullWidth
            progressPct={flowProgressPct}
            trackColor={theme.borderStrong}
            fillColor={theme.primaryIndicator}
            height={6}
            accessibilityLabel="Voortgang"
            accessibilityValue={{ min: 0, max: 100, now: clampProgressPct(flowProgressPct) }}
            style={styles.flowProgressBar}
          />
        </View>
      )}
      <ScrollView
        testID="result-summary-scroll"
        contentContainerStyle={[
          styles.scrollContent,
          centeredContentStyle,
          { paddingTop: resolveOliveRoom(height, fontScale) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.body}>{innerContent}</View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  // The same place and size as the bar of the onboarding.
  flowProgress: { alignItems: "center", paddingTop: 32, paddingBottom: 27, paddingHorizontal: 20 },
  flowProgressBar: { maxWidth: 168 },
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
    paddingBottom: 28,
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
  actionsWrap: {
    width: "100%",
    gap: 10,
    marginTop: 4,
  },
});
