import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Award, RotateCcw } from "lucide-react-native";
import { ResultHero } from "../../../components/suryoye-ui/ResultHero";
import { SummaryStatTile } from "../../../components/suryoye-ui/SummaryStatTile";
import { SuryoyeButton } from "../../../components/suryoye-ui/SuryoyeButton";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";

interface AlphabetPracticeSummaryProps {
  correctCount: number;
  totalCount: number;
  onRestart: () => void;
  onBack: () => void;
}

export const AlphabetPracticeSummary: React.FC<AlphabetPracticeSummaryProps> = ({
  correctCount,
  totalCount,
  onRestart,
  onBack,
}) => {
  const theme = useSuryoyeTheme();
  const accuracyPct = Math.round((correctCount / Math.max(1, totalCount)) * 100);
  const earnedXp = Math.max(5, correctCount * 2);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView contentContainerStyle={styles.summaryWrap}>
        <ResultHero
          icon={<Award size={36} color={theme.oliveText} />}
          title="Alfabetronde voltooid"
          subtitle="Goed geoefend met letters, verbindingsvormen en klinkers."
          tone="olive"
          size="md"
          style={styles.hero}
        />

        <View style={styles.statsRow}>
          <SummaryStatTile
            value={`${correctCount}/${totalCount}`}
            label="Goed"
            tone="neutral"
            compact
          />
          <SummaryStatTile value={`${accuracyPct}%`} label="Score" tone="olive" compact />
          <SummaryStatTile value={`+${earnedXp} XP`} label="Beloning" tone="primary" compact />
        </View>

        <View style={styles.actions}>
          <SuryoyeButton
            label="Nog een ronde"
            variant="primary"
            haptic="none"
            icon={<RotateCcw size={16} color={theme.onPrimary} />}
            onPress={onRestart}
            style={styles.fullWidthBtn}
          />

          <SuryoyeButton
            label="Terug naar alfabet"
            variant="secondary"
            haptic="none"
            onPress={onBack}
            style={styles.fullWidthBtn}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  summaryWrap: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 20,
    ...centeredContentStyle,
  },
  hero: {
    marginBottom: 22,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginBottom: 24,
  },
  actions: {
    width: "100%",
    gap: 10,
  },
  fullWidthBtn: {
    width: "100%",
  },
});
