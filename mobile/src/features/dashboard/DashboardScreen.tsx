import { useEffect, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { markBackupNoticeSeenAndDirty } from "../../core/backup/progressBackupService";
import { isBetaRequiringReinstall } from "../../core/config/releaseChannel";
import { progressBackupRepository } from "../../core/db/repositories";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { ChevronRight } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { useAppStore } from "../../store/useAppStore";
import { SurfaceCard } from "@suryoye-ui";
import { SURAYT_FONTS } from "../../theme/typography";
import { ScriptLessonId } from "../alphabet/engine/scriptCurriculum";
import {
  BETA_REINSTALL_WARNING_NL,
  DASHBOARD_LINKED_FILE_ERROR_NL,
  DASHBOARD_NOTICE_NL,
} from "../backup/model/backupCopy";
import { isBackupNoticeOnHold } from "../backup/model/saveOfferPolicy";
import type { LessonRouteParams } from "../lesson/model/lessonCompletionModel";
import { WordOfTheDayCard } from "./components/WordOfTheDayCard";
import { CourseProgressStrip } from "./components/CourseProgressStrip";
import { DailyGoalStrip } from "./components/DailyGoalStrip";
import { DashboardBackupNoticeCard } from "./components/DashboardBackupNoticeCard";
import { DashboardHeader } from "./components/DashboardHeader";
import { DashboardHeroCard } from "./components/DashboardHeroCard";
import { DashboardQuickTiles } from "./components/DashboardQuickTiles";
import { useDashboardSnapshot } from "./hooks/useDashboardSnapshot";

export default function DashboardScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();

  const totalXp = useAppStore((s) => s.totalXp);
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const currentStreak = useAppStore((s) => s.currentStreak);
  const lastManualExportAtMs = useAppStore((s) => s.lastManualExportAtMs);
  const linkedProgressFile = useAppStore((s) => s.linkedProgressFile);
  const saveOffer = useAppStore((s) => s.saveOffer);
  const saveOfferArmed = useAppStore((s) => s.saveOfferArmed);
  const cloudBackupNoticeSeen = useAppStore((s) => s.cloudBackupNoticeSeen);
  const [welcomeBackPending] = useState(() => progressBackupRepository.isWelcomeBackPending());
  const [backupNoticeDismissed, setBackupNoticeDismissed] = useState(
    () => cloudBackupNoticeSeen || progressBackupRepository.isBackupNoticeSeen()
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
    refreshSnapshot,
  } = useDashboardSnapshot({ enabled: !welcomeBackPending });
  const wordDueCount = breakdown.dueNowCount;
  const totalDueCount = wordDueCount + scriptDueCount;
  const totalLearned = breakdown.learningCount + breakdown.reviewCount + breakdown.masteredCount;
  const hasReviewActivity = totalLearned > 0 || scriptLearnedCount > 0 || totalDueCount > 0;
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
  const isBackupNoticeSeen = backupNoticeDismissed || cloudBackupNoticeSeen;
  const isLinkedFileVerified =
    linkedProgressFile?.error === null && linkedProgressFile.writtenAtMs !== null;
  const isBetaExportRequired =
    isBetaRequiringReinstall() && lastManualExportAtMs === null && !isLinkedFileVerified;
  const hasLinkedFileError =
    linkedProgressFile?.error === "no_access" || linkedProgressFile?.error === "failed";
  const showBackupUpgradeNotice =
    Platform.OS !== "web" &&
    onboardingPrefs.completed &&
    hasAnyProgress &&
    (hasLinkedFileError ||
      isBetaExportRequired ||
      (!isBackupNoticeSeen &&
        linkedProgressFile === null &&
        lastManualExportAtMs === null &&
        !isBackupNoticeOnHold(saveOffer, saveOfferArmed)));

  const markNoticeDismissed = () => {
    try {
      markBackupNoticeSeenAndDirty();
    } catch {
      // Non-blocking: still dismiss locally in UI.
    }
    useAppStore.getState().setCloudBackupNoticeSeen(true);
    setBackupNoticeDismissed(true);
  };

  const dismissBackupNotice = () => {
    triggerSelectionHaptic();
    markNoticeDismissed();
  };

  const openBackupFromNotice = () => {
    triggerSelectionHaptic();
    if (!isBetaExportRequired && !hasLinkedFileError) markNoticeDismissed();
    router.push("/settings/backup");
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

  const openDictionary = () => {
    triggerImpactHaptic("light");
    router.push("/(tabs)/dictionary");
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
        <DashboardHeader
          totalXp={totalXp}
          currentStreak={currentStreak}
          dailyGoalReached={todayXp >= dailyGoalXp}
          latinOnlyGreeting={isBrandNewScriptLearner}
          onOpenSettings={openSettings}
        />

        {/* 2. Adaptive Primary Action Hero Card */}
        {progress.primaryAction && (
          <DashboardHeroCard
            action={progress.primaryAction}
            onOpenLesson={openLesson}
            onOpenExam={openExam}
            onOpenReview={openReview}
            onOpenScriptLesson={openScriptLesson}
            onExamExpired={refreshSnapshot}
          />
        )}

        {/* 3. ZAY-34 Backup Upgrade Notice */}
        {showBackupUpgradeNotice ? (
          <DashboardBackupNoticeCard
            text={
              hasLinkedFileError
                ? DASHBOARD_LINKED_FILE_ERROR_NL
                : isBetaExportRequired
                  ? BETA_REINSTALL_WARNING_NL
                  : DASHBOARD_NOTICE_NL
            }
            onOpenBackup={openBackupFromNotice}
            onDismiss={hasLinkedFileError || isBetaExportRequired ? undefined : dismissBackupNotice}
          />
        ) : null}

        {/* 4. 2-Column Progress Bento (Daily Goal Ring + Phase Segments; full-width at 0 XP) */}
        {(showDailyGoalTile || hasCourseProgress) && (
          <View testID="dashboard-progress-bento" style={styles.progressBentoRow}>
            {showDailyGoalTile && (
              <DailyGoalStrip todayXp={todayXp} dailyGoalXp={dailyGoalXp} onPress={openStats} />
            )}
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
          <DashboardQuickTiles
            wordDueCount={wordDueCount}
            scriptDueCount={scriptDueCount}
            hasReviewActivity={hasReviewActivity}
            dictionaryWordCount={dictionaryWordCount}
            onOpenReview={openReview}
            onOpenDictionary={openDictionary}
          />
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
  progressBentoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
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
});
