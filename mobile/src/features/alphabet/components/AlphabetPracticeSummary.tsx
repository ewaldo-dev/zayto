import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Award, RotateCcw } from "lucide-react-native";
import { useSuryoyeTheme } from "../../../theme/colors";
import { centeredContentStyle } from "../../../theme/layout";
import { SURAYT_FONTS } from "../../../theme/typography";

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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <View style={styles.summaryWrap}>
        <View style={[styles.awardCircle, { backgroundColor: theme.oliveSoft }]}>
          <Award size={36} color={theme.oliveText} />
        </View>
        <Text style={[styles.summaryTitle, { color: theme.textPrimary }]}>
          Alfabetronde voltooid
        </Text>
        <Text style={[styles.summarySub, { color: theme.textSecondary }]}>
          Goed geoefend met letters, verbindingsvormen en klinkers.
        </Text>

        <View style={styles.statsRow}>
          <View
            style={[
              styles.statCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.statVal, { color: theme.textPrimary }]}>
              {correctCount}/{totalCount}
            </Text>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>Goed</Text>
          </View>
          <View
            style={[
              styles.statCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.statVal, { color: theme.oliveText }]}>{accuracyPct}%</Text>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>Score</Text>
          </View>
          <View
            style={[
              styles.statCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.statVal, { color: theme.primaryText }]}>+{earnedXp} XP</Text>
            <Text style={[styles.statLabel, { color: theme.textMuted }]}>Beloning</Text>
          </View>
        </View>

        <Pressable
          onPress={onRestart}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <RotateCcw size={16} color={theme.onPrimary} />
          <Text style={[styles.primaryBtnText, { color: theme.onPrimary }]}>Nog een ronde</Text>
        </Pressable>

        <Pressable
          onPress={onBack}
          style={({ pressed }) => [
            styles.secondaryBtn,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
            Terug naar alfabet
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  summaryWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    ...centeredContentStyle,
  },
  awardCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  summaryTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
  },
  summarySub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 14,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 22,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  statVal: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 18,
  },
  statLabel: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 11,
    marginTop: 2,
  },
  primaryBtn: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 10,
  },
  primaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 15,
  },
  secondaryBtn: {
    width: "100%",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    alignItems: "center",
  },
  secondaryBtnText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
});
