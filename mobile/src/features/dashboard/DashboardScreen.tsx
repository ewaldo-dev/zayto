import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { markBackupNoticeSeenAndDirty } from "../../core/backup/progressBackupService";
import { progressBackupRepository } from "../../core/db/repositories";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Flame,
  Layers,
  Settings,
  X,
} from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { useAppStore } from "../../store/useAppStore";
import { getLevelProgress } from "../../engine/levels";
import { DualScriptText } from "../../components/typography/DualScriptText";
import {
  LevelBadge,
  PILL_ICON_SIZE,
  Pill,
  PressableScale,
  resolvePillColors,
  SurfaceCard,
} from "@suryoye-ui";
import { SURAYT_FONTS } from "../../theme/typography";
import { ScriptLessonId } from "../alphabet/engine/scriptCurriculum";
import type { LessonRouteParams } from "../lesson/model/lessonCompletionModel";
import { WordOfTheDayCard } from "./components/WordOfTheDayCard";
import { CourseProgressStrip } from "./components/CourseProgressStrip";
import { DailyGoalStrip } from "./components/DailyGoalStrip";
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
  const cloudBackupEnabled = useAppStore((s) => s.cloudBackupEnabled);
  const [welcomeBackPending] = useState(() => progressBackupRepository.isWelcomeBackPending());
  const [backupNoticeDismissed, setBackupNoticeDismissed] = useState(() =>
    progressBackupRepository.isBackupNoticeSeen()
  );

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
  const tone = dailyGoalReached ? "olive" : "gold";
  const colors = resolvePillColors(tone, theme);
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
    if (welcomeBackPending) {
      router.replace("/welcome-back");
      return;
    }
    const needsLegalConsent = !onboardingPrefs.legalAcceptedAt;
    const needsInitialOnboarding = isBrandNewScriptLearner && !onboardingPrefs.completed;
    if (needsLegalConsent || needsInitialOnboarding) {
      router.replace("/onboarding");
    }
  }, [
    isBrandNewScriptLearner,
    onboardingPrefs.completed,
    onboardingPrefs.legalAcceptedAt,
    router,
    welcomeBackPending,
  ]);

  if (welcomeBackPending) {
    return null;
  }

  const hasAnyProgress =
    totalXp > 0 || totalLearned > 0 || scriptPhase.completedCount > 0 || scriptPhase.isSkipped;
  const showDailyGoalTile = todayXp > 0;
  const hasCourseProgress = Boolean(
    (progress.isScriptGateActive && progress.scriptPhase) ||
      (progress.currentPhase && progress.totalChaptersCount > 0)
  );
  const showBackupUpgradeNotice =
    Platform.OS !== "web" &&
    onboardingPrefs.completed &&
    cloudBackupEnabled &&
    !backupNoticeDismissed &&
    hasAnyProgress;

  const dismissBackupNotice = () => {
    triggerSelectionHaptic();
    markBackupNoticeSeenAndDirty();
    setBackupNoticeDismissed(true);
  };

  const openBackupSettingsFromNotice = () => {
    triggerSelectionHaptic();
    markBackupNoticeSeenAndDirty();
    setBackupNoticeDismissed(true);
    router.push({ pathname: "/settings", params: { focus: "backup" } });
  };

  const openAlphabetOverview = () => {
    triggerImpactHaptic("light");
    router.push("/alphabet");
  };

  const openLesson = (lessonId: string, params?: LessonRouteParams) => {
    triggerImpactHaptic("light");
    router.push({
      pathname: "/lesson/[id]",
      params: {
        id: lessonId,
        ...(params?.mode ? { mode: params.mode } : {}),
        ...(params?.examKey ? { examKey: params.examKey } : {}),
      },
    });
  };

  const openScriptLesson = (lessonId: ScriptLessonId) => {
    triggerImpactHaptic("light");
    router.push({ pathname: "/alphabet/lesson/[id]", params: { id: lessonId } });
  };

  const openScriptPlacement = () => {
    triggerImpactHaptic("light");
    router.push({ pathname: "/alphabet/exam", params: { mode: "placement" } });
  };

  const openExam = (examKey: string) => {
    triggerImpactHaptic("medium");
    if (examKey === "phase_script") {
      router.push({ pathname: "/alphabet/exam", params: { mode: "phase" } });
      return;
    }
    router.push({ pathname: "/exam/[key]", params: { key: examKey } });
  };

  const openLearnPath = () => {
    triggerImpactHaptic("light");
    router.push("/(tabs)/learn");
  };

  const openReview = () => {
    triggerImpactHaptic("light");
    router.push("/(tabs)/review");
  };

  const openStats = () => {
    triggerSelectionHaptic();
    router.push("/(tabs)/stats");
  };

  const openSettings = () => {
    triggerSelectionHaptic();
    router.push("/settings");
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 1. Compact Top Header: Surayt greeting + Settings icon & Streak/Level Pills */}
        <View style={styles.heroHeader}>
          <View style={styles.greetingWrap}>
            <Text style={[styles.greetingNl, { color: theme.textMuted }]}>
              {greeting.nl.toUpperCase()}
            </Text>
            <DualScriptText
              serto={greeting.serto}
              latin={greeting.latin}
              variant="xl"
              bold
              forceMode={isBrandNewScriptLearner ? "latin_only" : undefined}
            />
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={openSettings}
              hitSlop={{ top: 8, right: 6, bottom: 4, left: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Instellingen"
              style={({ pressed }) => [styles.settingsBtn, { opacity: pressed ? 0.65 : 1 }]}
            >
              <Settings size={21} color={theme.textSecondary} />
            </Pressable>

            <View style={styles.headerPills}>
              <Pill
                label={`${currentStreak}`}
                tone={tone}
                size="md"
                accessibilityLabel={`Reeks van ${currentStreak} ${currentStreak === 1 ? "dag" : "dagen"}`}
                leadingIcon={
                  <Flame
                    size={PILL_ICON_SIZE.md}
                    color={colors.text}
                    fill={tone === "olive" ? theme.olive : colors.text}
                  />
                }
              />

              <Pill
                label={`Lvl ${levelProg.level}`}
                tone="elevated"
                size="md"
                accessibilityLabel={`Level ${levelProg.level}`}
                leadingIcon={<LevelBadge tier={levelProg.tier} size={20} />}
              />
            </View>
          </View>
        </View>

        {/* 2. Adaptive Primary Action Hero Card */}
        {progress.primaryAction && (
          <DashboardHeroCard
            action={progress.primaryAction}
            onOpenLesson={openLesson}
            onOpenExam={openExam}
            onOpenReview={openReview}
            onOpenScriptLesson={openScriptLesson}
          />
        )}

        {/* 3. ZAY-34 Backup Upgrade Notice */}
        {showBackupUpgradeNotice ? (
          <SurfaceCard
            testID="dashboard-backup-upgrade-notice"
            tone="elevated"
            padding="sm"
            style={styles.backupNoticeCard}
          >
            <View
              testID="dashboard-backup-icon-badge"
              style={[styles.backupNoticeIconBadge, { backgroundColor: theme.oliveSoft }]}
            >
              <Cloud size={18} color={theme.oliveText} />
            </View>
            <View style={styles.backupNoticeBody}>
              <Text style={[styles.backupNoticeText, { color: theme.textPrimary }]}>
                Voortgang wordt voortaan automatisch bewaard.
              </Text>
              <Pressable
                testID="dashboard-backup-notice-settings"
                onPress={openBackupSettingsFromNotice}
                accessibilityRole="button"
                accessibilityLabel="Aanpassen"
                style={({ pressed }) => [styles.backupNoticeLink, { opacity: pressed ? 0.65 : 1 }]}
              >
                <Text style={[styles.backupNoticeLinkText, { color: theme.primaryText }]}>
                  Aanpassen
                </Text>
                <ChevronRight size={14} color={theme.primaryText} />
              </Pressable>
            </View>
            <Pressable
              testID="dashboard-backup-notice-dismiss"
              onPress={dismissBackupNotice}
              accessibilityRole="button"
              accessibilityLabel="Melding sluiten"
              style={({ pressed }) => [
                styles.backupNoticeDismissBtn,
                { opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <X size={18} color={theme.textMuted} />
            </Pressable>
          </SurfaceCard>
        ) : null}

        {/* 4. 2-Column Progress Bento (Daily Goal Ring + Phase Segments; full-width at 0 XP) */}
        {(showDailyGoalTile || hasCourseProgress) && (
          <View testID="dashboard-progress-bento" style={styles.progressBentoRow}>
            <DailyGoalStrip onPress={openStats} />
            <CourseProgressStrip
              progress={progress}
              compact={showDailyGoalTile}
              onPress={openLearnPath}
            />
          </View>
        )}

        {/* 3b. Single Calm Alphabet Overview + Optional Placement Check */}
        {scriptPhase.isPlacementRelevant && progress.primaryAction?.kind === "script_lesson" && (
          <View style={styles.scriptShortcuts}>
            <SurfaceCard
              tone="elevated"
              padding="sm"
              onPress={openAlphabetOverview}
              style={styles.placementCard}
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
            </SurfaceCard>

            {showPlacementShortcut && (
              <SurfaceCard
                tone="elevated"
                padding="sm"
                onPress={openScriptPlacement}
                style={styles.placementCard}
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
              </SurfaceCard>
            )}
          </View>
        )}

        {/* 4. 2-Column Bento Grid (unlocked after first lesson to avoid day-1 choice overload) */}
        {!isBrandNewScriptLearner && (
          <View style={styles.bentoRow}>
            <PressableScale
              onPress={openReview}
              accessibilityRole="button"
              borderRadius={16}
              showPressTint
              activeScale={0.97}
              style={[
                styles.bentoTile,
                {
                  backgroundColor: hasReviewActivity ? theme.oliveSoft : theme.surfaceElevated,
                  borderColor: hasReviewActivity ? theme.olive : theme.border,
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
            </PressableScale>

            <PressableScale
              onPress={() => {
                triggerImpactHaptic("light");
                router.push("/(tabs)/dictionary");
              }}
              accessibilityRole="button"
              borderRadius={16}
              showPressTint
              activeScale={0.97}
              style={[
                styles.bentoTile,
                {
                  backgroundColor: theme.goldSoft,
                  borderColor: theme.goldBorder,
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
            </PressableScale>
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
  settingsBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  heroHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  greetingWrap: {
    flex: 1,
    minWidth: 0,
  },
  greetingNl: {
    fontFamily: "NotoSans-Bold",
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
  },
  headerActions: {
    alignItems: "flex-end",
    gap: 8,
    flexShrink: 0,
  },
  headerPills: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 8,
  },
  progressBentoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  bentoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  bentoTile: {
    flex: 1,
    borderRadius: 16,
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
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 22,
    marginBottom: 2,
  },
  bentoTitle: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 14,
  },
  bentoSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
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
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
    columnGap: 8,
    rowGap: 4,
  },
  placementPrompt: {
    fontFamily: SURAYT_FONTS.latinRegular,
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
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  backupNoticeCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  backupNoticeIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  backupNoticeBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  backupNoticeText: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  backupNoticeLink: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 44,
    marginTop: -4,
    marginBottom: -8,
    gap: 2,
  },
  backupNoticeLinkText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
  },
  backupNoticeDismissBtn: {
    minWidth: 44,
    minHeight: 44,
    marginTop: -8,
    marginRight: -8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
