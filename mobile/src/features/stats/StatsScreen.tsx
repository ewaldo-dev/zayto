import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Settings } from "lucide-react-native";
import { PressableScale } from "../../components/suryoye-ui/PressableScale";
import { triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { LETTER_SPACING, SPACING } from "../../theme/tokens";
import { SURAYT_FONTS } from "../../theme/typography";
import { OliveBranchWeekCard } from "./components/OliveBranchWeekCard";
import { PassportStageCard } from "./components/PassportStageCard";
import { RankHeroCard } from "./components/RankHeroCard";
import { useStatsController } from "./hooks/useStatsController";

export default function StatsScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const ctrl = useStatsController();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={[styles.screenTitle, { color: theme.textPrimary }]}>Voortgang</Text>
          <PressableScale
            onPress={() => {
              triggerSelectionHaptic();
              router.push("/settings");
            }}
            activeScale={0.94}
            accessibilityRole="button"
            accessibilityLabel="Instellingen"
            style={styles.settingsBtn}
          >
            <Settings size={22} color={theme.textPrimary} />
          </PressableScale>
        </View>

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
          onStartLesson={() => router.push("/(tabs)/learn")}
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
              onPracticeWeakAll={() =>
                router.push({
                  pathname: "/alphabet/lesson/[id]",
                  params: { id: "weak", mode: "weak" },
                })
              }
              onPracticeSingleWeak={(itemId) =>
                router.push({
                  pathname: "/alphabet/lesson/[id]",
                  params: { id: "weak", mode: "weak", ...(itemId ? { itemId } : {}) },
                })
              }
              onOpenAlphabet={() => router.push("/alphabet")}
              onOpenAlphabetPractice={() => router.push("/alphabet/practice")}
              onPracticeStruggles={() =>
                router.push({ pathname: "/review-session", params: { mode: "struggle" } })
              }
              onOpenLearnPath={() => router.push("/(tabs)/learn")}
            />
          );
        })}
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  screenTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 28,
    letterSpacing: LETTER_SPACING.screenTitle,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    marginRight: -10,
  },
  passportHeader: {
    marginTop: SPACING.sectionTop - SPACING.cardGap,
    marginBottom: 12,
    gap: 2,
  },
  passportHeading: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 20,
    letterSpacing: LETTER_SPACING.sectionHeading,
  },
  passportSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
  },
});
