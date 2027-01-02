import { useEffect, useRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type Href, useRouter } from "expo-router";
import { markBackupNoticeSeenAndDirty } from "../../core/backup/progressBackupService";
import { isBetaRequiringReinstall } from "../../core/config/releaseChannel";
import { progressBackupRepository } from "../../core/db/repositories";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle } from "../../theme/layout";
import { useAppStore } from "../../store/useAppStore";
import { NavRowCard } from "@suryoye-ui";
import { SURAYT_FONTS } from "../../theme/typography";
import { ScriptLessonId } from "../alphabet/engine/scriptCurriculum";
import {
  BETA_REINSTALL_WARNING_NL,
  DASHBOARD_LINKED_FILE_ERROR_NL,
  DASHBOARD_NOTICE_NL,
} from "../backup/model/backupCopy";
import { isBackupNoticeOnHold } from "../backup/model/saveOfferPolicy";
import type { LessonRouteParams } from "../lesson/model/lessonCompletionModel";
import { buildDueReviewHref, buildMissedWordsHref } from "../review/model/reviewSessionRoute";
import { WordOfTheDayCard } from "./components/WordOfTheDayCard";
import { CourseProgressStrip } from "./components/CourseProgressStrip";
import { DailyGoalStrip } from "./components/DailyGoalStrip";
import { DashboardBackupNoticeCard } from "./components/DashboardBackupNoticeCard";
import { DashboardHeader } from "./components/DashboardHeader";
import { DashboardHeroCard } from "./components/DashboardHeroCard";
import { PracticeSuggestionRow } from "./components/PracticeSuggestionRow";
import type { ScriptRoundDefinition } from "../alphabet/engine/scriptRounds";
import { buildScriptLessonHref } from "../../engine/courseStepRoute";
import { ScriptSideRow } from "./components/ScriptSideRow";
import { useOpenOnce } from "../../hooks/useOpenOnce";
import { useDashboardSnapshot } from "./hooks/useDashboardSnapshot";
import { resolvePracticeSuggestion } from "./model/practiceSuggestionModel";
import { SCRIPT_PHASE_EXAM_KEY } from "../../engine/learningPathMeta";
import { isPathNoticePending } from "../../engine/learningPathTransition";
import { countLearnedWords } from "../../engine/srsMastery";
import { getSertoAccess } from "../../engine/learningProgressReader";
import { getScriptWording } from "../../engine/scriptWording";

export default function DashboardScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const openOnce = useOpenOnce();

  const totalXp = useAppStore((s) => s.totalXp);
  const todayXp = useAppStore((s) => s.todayXp);
  const dailyGoalXp = useAppStore((s) => s.dailyGoalXp);
  const currentStreak = useAppStore((s) => s.currentStreak);
  const practicedToday = useAppStore((s) => s.practicedToday);
  const lastManualExportAtMs = useAppStore((s) => s.lastManualExportAtMs);
  const linkedProgressFile = useAppStore((s) => s.linkedProgressFile);
  const saveOffer = useAppStore((s) => s.saveOffer);
  const saveOfferArmed = useAppStore((s) => s.saveOfferArmed);
  const saveOfferPostponedAtMs = useAppStore((s) => s.saveOfferPostponedAtMs);
  const lastReminderOfferAtMs = useAppStore((s) => s.reminder.lastOfferedAtMs);
  const cloudBackupNoticeSeen = useAppStore((s) => s.cloudBackupNoticeSeen);
  const [welcomeBackPending] = useState(() => progressBackupRepository.isWelcomeBackPending());
  const [pathNoticePending] = useState(isPathNoticePending);
  const [backupNoticeDismissed, setBackupNoticeDismissed] = useState(
    () => cloudBackupNoticeSeen || progressBackupRepository.isBackupNoticeSeen()
  );

  const {
    progress,
    firstRoundNewWords,
    letterSigns,
    breakdown,
    practice,
    wordOfTheDay,
    scriptPhase,
    onboardingPrefs,
    refreshSnapshot,
  } = useDashboardSnapshot({ enabled: !welcomeBackPending });
  const totalLearned = countLearnedWords(breakdown);
  const showWordOfTheDay =
    Boolean(wordOfTheDay) &&
    (totalLearned > 0 || scriptPhase.completedCount > 0 || scriptPhase.isSkipped);
  const learningGoal = useAppStore((s) => s.learningGoal);
  const sertoAccess = getSertoAccess(learningGoal, scriptPhase);
  const isBrandNewScriptLearner =
    scriptPhase.completedCount === 0 && !scriptPhase.isSkipped && totalLearned === 0;
  // Unlocked after the first lesson to avoid day-1 choice overload.
  const practiceSuggestion = isBrandNewScriptLearner
    ? null
    : resolvePracticeSuggestion(progress.primaryAction, practice);
  const showEarlyExamShortcut =
    scriptPhase.isPhaseExamEarly &&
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
      return;
    }
    if (pathNoticePending) router.replace("/path-renewed");
  }, [
    isBrandNewScriptLearner,
    onboardingPrefs.completed,
    onboardingPrefs.legalAcceptedAt,
    pathNoticePending,
    router,
    welcomeBackPending,
  ]);

  if (welcomeBackPending || pathNoticePending) {
    return null;
  }

  const hasAnyProgress =
    totalXp > 0 || totalLearned > 0 || scriptPhase.completedCount > 0 || scriptPhase.isSkipped;
  // After the last phase exam the strip would only repeat the last phase.
  const hasCourseProgress =
    progress.primaryAction?.kind !== "completed" &&
    Boolean(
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
        !isBackupNoticeOnHold({
          state: saveOffer,
          isArmed: saveOfferArmed,
          lastReminderOfferAtMs,
          postponedAtMs: saveOfferPostponedAtMs,
        })));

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

  const openLesson = (lessonId: string, params?: LessonRouteParams) =>
    openOnce(() => {
      triggerImpactHaptic("light");
      router.push({
        pathname: "/lesson/[id]",
        params: {
          id: lessonId,
          ...(params?.mode ? { mode: params.mode } : {}),
          ...(params?.examKey ? { examKey: params.examKey } : {}),
        },
      });
    });

  const openStep = (href: Href) =>
    openOnce(() => {
      triggerImpactHaptic("light");
      router.push(href);
    });

  const openScriptLesson = (lessonId: ScriptLessonId, round?: ScriptRoundDefinition) =>
    openStep(buildScriptLessonHref(lessonId, round));

  const openScriptExam = () =>
    openOnce(() => {
      triggerImpactHaptic("light");
      router.push("/alphabet/exam");
    });

  const openExam = (examKey: string) =>
    openOnce(() => {
      triggerImpactHaptic("medium");
      if (examKey === SCRIPT_PHASE_EXAM_KEY) {
        router.push("/alphabet/exam");
        return;
      }
      router.push({ pathname: "/exam/[key]", params: { key: examKey } });
    });

  const openLearnPath = () => {
    triggerImpactHaptic("light");
    router.push("/(tabs)/learn");
  };

  const openReview = () => {
    triggerImpactHaptic("light");
    router.push("/(tabs)/review");
  };

  const startSuggestedPractice = () => {
    if (!practiceSuggestion) return;
    openOnce(() => {
      triggerImpactHaptic("light");
      router.push(
        practiceSuggestion.kind === "missed"
          ? buildMissedWordsHref(practiceSuggestion.wordIds)
          : buildDueReviewHref()
      );
    });
  };

  const openStats = () => {
    triggerSelectionHaptic();
    router.push("/(tabs)/stats");
  };

  const openSettings = () => {
    router.push("/settings");
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top Header: utility bar (streak and level pill, settings) above Surayt greeting */}
        <DashboardHeader
          totalXp={totalXp}
          currentStreak={currentStreak}
          practicedToday={practicedToday}
          isSertoReadable={(serto) => !isBrandNewScriptLearner && sertoAccess.isOpen(serto)}
          onOpenSettings={openSettings}
        />

        {/* 2-Column Progress Bento (Daily Goal Ring + Phase Segments) */}
        <View testID="dashboard-progress-bento" style={styles.progressBentoRow}>
          <DailyGoalStrip todayXp={todayXp} dailyGoalXp={dailyGoalXp} onPress={openStats} />
          {hasCourseProgress && <CourseProgressStrip progress={progress} onPress={openLearnPath} />}
        </View>

        {/* The one practice round that needs the most work now */}
        {practiceSuggestion && (
          <PracticeSuggestionRow suggestion={practiceSuggestion} onPress={startSuggestedPractice} />
        )}

        {/* Below the tiles and the practice row, so the primary action sits near the thumb */}
        {progress.primaryAction && (
          <DashboardHeroCard
            action={progress.primaryAction}
            firstRoundNewWords={firstRoundNewWords}
            letterSigns={letterSigns}
            onOpenLesson={openLesson}
            onOpenExam={openExam}
            onOpenReview={openReview}
            onOpenScriptLesson={openScriptLesson}
            onOpenStep={openStep}
            onOpenLearnPath={openLearnPath}
            onExamExpired={refreshSnapshot}
          />
        )}

        {progress.scriptSideAction && (
          <ScriptSideRow action={progress.scriptSideAction} onPress={openScriptExam} />
        )}

        {/* ZAY-34 Backup Upgrade Notice */}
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

        {/* Single Calm Alphabet Overview + Optional Early Fasetoets 1 */}
        {scriptPhase.isPhaseExamEarly && progress.primaryAction?.kind === "script_lesson" && (
          <View style={styles.scriptShortcuts}>
            <NavRowCard onPress={openAlphabetOverview}>
              <Text style={[styles.shortcutPrompt, { color: theme.textSecondary }]}>
                Alfabetoverzicht (22 letters)
              </Text>
              <Text style={[styles.shortcutActionText, { color: theme.primaryText }]}>Bekijk</Text>
            </NavRowCard>

            {showEarlyExamShortcut && (
              <NavRowCard onPress={openScriptExam}>
                <Text style={[styles.shortcutPrompt, { color: theme.textSecondary }]}>
                  Kun je het schrift al lezen?
                </Text>
                <Text style={[styles.shortcutActionText, { color: theme.primaryText }]}>
                  Doe {getScriptWording().examInSentenceNl}
                </Text>
              </NavRowCard>
            )}
          </View>
        )}

        {/* Word of the Day: Audio Spotlight Card (unlocked after first milestone) */}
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
    paddingTop: 14,
    paddingBottom: 20,
  },
  progressBentoRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  scriptShortcuts: {
    gap: 8,
    marginBottom: 12,
  },
  shortcutPrompt: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  shortcutActionText: {
    fontFamily: SURAYT_FONTS.latinBold,
    fontSize: 13,
    marginTop: 2,
  },
});
