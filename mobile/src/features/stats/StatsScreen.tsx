import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { SURAYT_FONTS } from "../../theme/typography";
import { OliveBranchWeekCard } from "./components/OliveBranchWeekCard";
import { PassportStageCard } from "./components/PassportStageCard";
import { RankHeroCard } from "./components/RankHeroCard";
import { useStatsController } from "./hooks/useStatsController";
import { FeedbackSettingsCard } from "../feedback/components/FeedbackSettingsCard";

export default function StatsScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const ctrl = useStatsController();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Voortgang</Text>

        <RankHeroCard
          levelProgress={ctrl.levelProgress}
          todayXp={ctrl.todayXp}
          dailyGoalXp={ctrl.dailyGoalXp}
          currentStreak={ctrl.currentStreak}
          longestStreak={ctrl.longestStreak}
          learnedKpi={ctrl.learnedKpi}
        />

        <OliveBranchWeekCard
          cells={ctrl.weekCells}
          summary={ctrl.weekSummary}
          selectedIndex={ctrl.selectedDayIndex}
          onSelectDay={ctrl.setSelectedDayIndex}
        />

        <View style={styles.passportHeader}>
          <Text style={[styles.passportHeading, { color: theme.textPrimary }]}>
            Jouw leerpaspoort
          </Text>
          <Text style={[styles.passportSub, { color: theme.textMuted }]}>
            Elke fase groeit mee met je voortgang
          </Text>
        </View>

        {ctrl.passportStages.map((stage) => {
          const expanded = ctrl.isStageExpanded(stage.key, stage.defaultExpanded);
          return (
            <PassportStageCard
              key={stage.key}
              stage={stage}
              expanded={expanded}
              onToggleExpand={() => ctrl.toggleStage(stage.key, expanded)}
              scriptMastery={ctrl.scriptMastery}
              inkGroups={ctrl.inkGroups}
              breakdown={ctrl.breakdown}
              dictionaryWordCount={ctrl.dictionaryWordCount}
              struggleWords={ctrl.struggleWords}
              onPracticeWeakAll={() => router.push("/alphabet/lesson/weak?mode=weak" as any)}
              onPracticeSingleWeak={(itemId) =>
                router.push(
                  `/alphabet/lesson/weak?mode=weak&itemId=${encodeURIComponent(itemId)}` as any
                )
              }
              onOpenAlphabet={() => router.push("/alphabet" as any)}
              onPracticeStruggles={() => router.push("/review-session?mode=struggle" as any)}
              onOpenLearnPath={() => router.push("/(tabs)/learn" as any)}
            />
          );
        })}

        <FeedbackSettingsCard />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  screenTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 24,
    marginBottom: 14,
  },
  passportHeader: {
    marginTop: 4,
    marginBottom: 10,
    gap: 2,
  },
  passportHeading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 17,
  },
  passportSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
  },
});
