import { useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { BookOpen, CheckCircle2, ChevronRight, Flame, Layers, Settings } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { useAppStore } from "../../store/useAppStore";
import { getLevelProgress } from "../../engine/levels";
import { DualScriptText } from "../../components/typography/DualScriptText";
import { LevelBadge } from "../../components/suryoye-ui/LevelBadge";
import { ScriptLessonId } from "../alphabet/engine/scriptCurriculum";
import { WordOfTheDayCard } from "./components/WordOfTheDayCard";
import { CourseProgressStrip } from "./components/CourseProgressStrip";
import { formatDueCountsNl } from "../review/model/reviewDueModel";
import { DashboardHeroCard } from "./components/DashboardHeroCard";
import { useDashboardSnapshot } from "./hooks/useDashboardSnapshot";

function getTimeBasedSuraytGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      serto: "ܒܪܺܝܟ݂ ܨܰܦܪܐ",
      latin: "Brix ṣafro",
      nl: "Goedemorgen",
    };
  }
  if (hour >= 18 || hour < 5) {
    return {
      serto: "ܒܪܺܝܟ݂ ܪܰܡܫܐ",
      latin: "Brix ramšo",
      nl: "Goedenavond",
    };
  }
  return {
    serto: "ܫܠܳܡܐ ܥܰܠܽܘܟ݂",
    latin: "Šlomo ʻalux",
    nl: "Welkom terug",
  };
}

export default function DashboardScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();

  const totalXp = useAppStore((s) => s.totalXp);
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const currentStreak = useAppStore((s) => s.currentStreak);

  const {
    progress,
    breakdown,
    scriptDueCount,
    scriptLearnedCount,
    dictionaryWordCount,
    wordOfTheDay,
    scriptPhase,
    onboardingPrefs,
  } = useDashboardSnapshot();
  const levelProg = getLevelProgress(totalXp);
  const greeting = getTimeBasedSuraytGreeting();

  const dailyGoalReached = todayXp >= dailyGoalXp;
  const wordDueCount = breakdown.dueNowCount;
  const totalDueCount = wordDueCount + scriptDueCount;
  const totalLearned = breakdown.learningCount + breakdown.reviewCount + breakdown.masteredCount;
  const hasReviewActivity = totalLearned > 0 || scriptLearnedCount > 0 || totalDueCount > 0;
  const totalWordsLabel =
    dictionaryWordCount > 0 ? dictionaryWordCount.toLocaleString("nl-NL") : null;
  const showWordOfTheDay =
    Boolean(wordOfTheDay) &&
    (totalLearned > 0 || scriptPhase.completedCount > 0 || scriptPhase.isSkipped);
  const isBrandNewScriptLearner =
    scriptPhase.completedCount === 0 && !scriptPhase.isSkipped && totalLearned === 0;
  const showPlacementShortcut =
    scriptPhase.isPlacementRelevant &&
    (!onboardingPrefs.completed || onboardingPrefs.learnerProfile === "reader");
  const didCheckOnboardingRef = useRef(false);

  useEffect(() => {
    if (didCheckOnboardingRef.current) return;
    didCheckOnboardingRef.current = true;
    const needsLegalConsent = !onboardingPrefs.legalAcceptedAt;
    const needsInitialOnboarding = isBrandNewScriptLearner && !onboardingPrefs.completed;
    if (needsLegalConsent || needsInitialOnboarding) {
      router.replace("/onboarding" as any);
    }
  }, [isBrandNewScriptLearner, onboardingPrefs.completed, onboardingPrefs.legalAcceptedAt, router]);

  const openAlphabetOverview = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/alphabet" as any);
  };

  const openLesson = async (lessonId: string, query?: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const suffix = query ? `?${query}` : "";
    router.push(`/lesson/${lessonId}${suffix}` as any);
  };

  const openScriptLesson = async (lessonId: ScriptLessonId) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/alphabet/lesson/${lessonId}` as any);
  };

  const openScriptPlacement = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/alphabet/exam?mode=placement" as any);
  };

  const openExam = async (examKey: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (examKey === "phase_script") {
      router.push("/alphabet/exam?mode=phase" as any);
      return;
    }
    router.push(`/exam/${examKey}` as any);
  };

  const openLearnPath = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/(tabs)/learn" as any);
  };

  const openReview = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/(tabs)/review" as any);
  };

  const openSettings = () => {
    void Haptics.selectionAsync();
    router.push("/settings" as any);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 1. Compact Top Header: Greeting label + Settings icon, then Surayt greeting + Streak & Level Pills */}
        <View style={styles.greetingTopRow}>
          <Text style={[styles.greetingNl, { color: theme.textMuted }]}>
            {greeting.nl.toUpperCase()}
          </Text>
          <Pressable
            onPress={openSettings}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Instellingen"
            style={({ pressed }) => [styles.settingsBtn, { opacity: pressed ? 0.65 : 1 }]}
          >
            <Settings size={21} color={theme.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.heroHeader}>
          <View style={styles.greetingWrap}>
            <DualScriptText
              serto={greeting.serto}
              latin={greeting.latin}
              variant="xl"
              bold
              forceMode={isBrandNewScriptLearner ? "latin_only" : undefined}
              interactiveToggle
            />
          </View>

          <View style={styles.headerPills}>
            <View
              style={[
                styles.statPill,
                {
                  backgroundColor: dailyGoalReached ? theme.oliveSoft : theme.goldSoft,
                  borderColor: dailyGoalReached ? theme.olive : theme.goldBorder,
                },
              ]}
            >
              <Flame
                size={15}
                color={dailyGoalReached ? theme.oliveText : theme.saffronText}
                fill={dailyGoalReached ? theme.olive : theme.saffronText}
              />
              <Text style={[styles.statPillText, { color: theme.textPrimary }]}>
                {currentStreak}
              </Text>
            </View>

            <View
              style={[
                styles.statPill,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: levelProg.tier.primaryColor,
                  paddingLeft: 4,
                  paddingRight: 10,
                  paddingVertical: 3,
                },
              ]}
            >
              <LevelBadge tier={levelProg.tier} size={24} />
              <Text style={[styles.statPillText, { color: theme.textPrimary }]}>
                Lvl {levelProg.level}
              </Text>
            </View>
          </View>
        </View>

        {/* 2. Compact Course Progress Strip (Part 1 Script or Active Phase) */}
        <CourseProgressStrip progress={progress} onPress={openLearnPath} />

        {/* 3. Adaptive Primary Action Hero Card */}
        {progress.primaryAction && (
          <DashboardHeroCard
            action={progress.primaryAction}
            onOpenLesson={openLesson}
            onOpenExam={openExam}
            onOpenReview={openReview}
            onOpenScriptLesson={openScriptLesson}
          />
        )}

        {/* 3b. Single Calm Alphabet Overview + Optional Placement Check */}
        {scriptPhase.isPlacementRelevant && progress.primaryAction?.kind === "script_lesson" && (
          <View style={styles.scriptShortcuts}>
            <Pressable
              onPress={openAlphabetOverview}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.placementCard,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
            >
              <Text style={[styles.placementPrompt, { color: theme.textSecondary }]}>
                Alfabetoverzicht (22 letters)
              </Text>
              <View style={styles.placementAction}>
                <Text style={[styles.placementActionText, { color: theme.primaryText }]}>
                  Bekijk
                </Text>
                <ChevronRight size={15} color={theme.primaryText} />
              </View>
            </Pressable>

            {showPlacementShortcut && (
              <Pressable
                onPress={openScriptPlacement}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.placementCard,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                <Text style={[styles.placementPrompt, { color: theme.textSecondary }]}>
                  Kun je het schrift al lezen?
                </Text>
                <View style={styles.placementAction}>
                  <Text style={[styles.placementActionText, { color: theme.primaryText }]}>
                    Doe leestest
                  </Text>
                  <ChevronRight size={15} color={theme.primaryText} />
                </View>
              </Pressable>
            )}
          </View>
        )}

        {/* 4. 2-Column Bento Grid (unlocked after first lesson to avoid day-1 choice overload) */}
        {!isBrandNewScriptLearner && (
          <View style={styles.bentoRow}>
            <Pressable
              onPress={openReview}
              style={({ pressed }) => [
                styles.bentoTile,
                {
                  backgroundColor: hasReviewActivity ? theme.oliveSoft : theme.surfaceElevated,
                  borderColor: hasReviewActivity ? theme.olive : theme.border,
                  opacity: pressed ? 0.9 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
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
            </Pressable>

            <Pressable
              onPress={async () => {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/(tabs)/dictionary" as any);
              }}
              style={({ pressed }) => [
                styles.bentoTile,
                {
                  backgroundColor: theme.goldSoft,
                  borderColor: theme.goldBorder,
                  opacity: pressed ? 0.9 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
              ]}
            >
              <View style={[styles.bentoIconWrap, { backgroundColor: theme.saffron }]}>
                <BookOpen size={18} color={theme.onSaffron} />
              </View>

              {totalWordsLabel && (
                <Text style={[styles.bentoMetric, { color: theme.textPrimary }]}>
                  {totalWordsLabel}
                </Text>
              )}
              <Text style={[styles.bentoTitle, { color: theme.textPrimary }]}>Woordenboek</Text>
              <Text style={[styles.bentoSub, { color: theme.textSecondary }]}>Zoek & luister</Text>
            </Pressable>
          </View>
        )}

        {/* 5. Word of the Day: Audio Spotlight Card (unlocked after first milestone) */}
        {showWordOfTheDay && wordOfTheDay && <WordOfTheDayCard word={wordOfTheDay} />}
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
    paddingTop: 10,
    paddingBottom: 28,
  },
  greetingTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  settingsBtn: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  heroHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    rowGap: 8,
    marginBottom: 12,
  },
  greetingWrap: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  greetingNl: {
    fontFamily: "NotoSans-Bold",
    fontSize: 11,
    letterSpacing: 1.1,
  },
  headerPills: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    gap: 5,
  },
  statPillText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
  },
  bentoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  bentoTile: {
    flex: 1,
    borderRadius: 18,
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
    fontFamily: "NotoSans-Bold",
    fontSize: 22,
    marginBottom: 2,
  },
  bentoTitle: {
    fontFamily: "NotoSans-Bold",
    fontSize: 14,
  },
  bentoSub: {
    fontFamily: "NotoSans-Regular",
    fontSize: 12,
    marginTop: 2,
  },
  scriptShortcuts: {
    gap: 8,
    marginBottom: 14,
  },
  placementCard: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    columnGap: 8,
    rowGap: 4,
  },
  placementPrompt: {
    fontFamily: "NotoSans-Regular",
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  placementAction: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 18,
    gap: 2,
    flexShrink: 0,
  },
  placementActionText: {
    fontFamily: "NotoSans-Bold",
    fontSize: 13,
  },
});
