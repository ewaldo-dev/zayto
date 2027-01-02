import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { AlertCircle, BookOpen, RotateCcw, Volume2, VolumeX } from "lucide-react-native";
import { useSuryoyeTheme } from "../../theme/colors";
import { centeredContentStyle, COMPACT_HEIGHT_BREAKPOINT } from "../../theme/layout";
import { preventOrphanWrap, SURAYT_FONTS } from "../../theme/typography";
import { triggerImpactHaptic, triggerSelectionHaptic } from "../../core/utils/hapticsUtils";
import { updateUserPreferences } from "../../core/preferences/userPreferencesActions";
import { useAppStore } from "../../store/useAppStore";
import {
  analyticsRepository,
  speakingProgressRepository,
  SpeakingSummary,
  VocabularyBreakdown,
} from "../../core/db/repositories";
import { NavRowCard, Pill, TabScreenHeader } from "@suryoye-ui";
import { SpeakingQueueBanner } from "../../components/exercises/SpeakingQueueBanner";
import { getLearningPath, isReadWriteOnly } from "../../engine/learningPathMeta";
import { readScriptPhaseSummary } from "../../engine/learningProgressReader";
import { syncUserStatsFromDb } from "../../engine/tracker";
import { useOpenOnce } from "../../hooks/useOpenOnce";
import { useRefreshOnReturn } from "../../hooks/useRefreshOnReturn";
import { ReviewEmptyStateCard } from "./components/ReviewEmptyStateCard";
import { ReviewCaughtUpCard, ReviewDueHeroCard } from "./components/ReviewLobbyStatusCards";
import { buildReviewLobbyViewModel } from "./reviewLobbyModel";
import { resolvePlannedReviewCounts } from "./model/reviewDueModel";
import { countLearnedWords } from "../../engine/srsMastery";

interface ReviewLobbyState {
  breakdown: VocabularyBreakdown;
  struggleCount: number;
  isScriptPhasePending: boolean;
  scriptDueCount: number;
  scriptLearnedCount: number;
  paradigmDueCount: number;
  paradigmLearnedCount: number;
  wordSpeakingSummary: SpeakingSummary;
}

function readReviewLobbyState(): ReviewLobbyState {
  const breakdown = analyticsRepository.getVocabularyBreakdown();
  const struggleCount = analyticsRepository.countStruggleWords(10);
  const scriptPhase = readScriptPhaseSummary();
  const scriptDueCount = analyticsRepository.getDueScriptReviewCount();
  const scriptLearnedCount = analyticsRepository.getScriptLearnedCount();
  const paradigmDueCount = analyticsRepository.getDueParadigmReviewCount();
  const paradigmLearnedCount = analyticsRepository.getParadigmLearnedCount();
  const wordSpeakingSummary = speakingProgressRepository.getTrackedSummaryByKinds(["word"]);
  return {
    breakdown,
    struggleCount,
    isScriptPhasePending:
      getLearningPath().scriptTrack === "first" && !scriptPhase.isPhaseFullyPassed,
    scriptDueCount,
    scriptLearnedCount,
    paradigmDueCount,
    paradigmLearnedCount,
    wordSpeakingSummary,
  };
}

export default function ReviewLobbyScreen() {
  const theme = useSuryoyeTheme();
  const router = useRouter();
  const learningGoal = useAppStore((s) => s.learningGoal);
  const openOnce = useOpenOnce();
  const { height: windowHeight } = useWindowDimensions();
  const isCompactHeight = windowHeight < COMPACT_HEIGHT_BREAKPOINT;

  const reviewSilentMode = useAppStore((s) => s.reviewSilentMode);

  const [state, setState] = useState<ReviewLobbyState>(() => readReviewLobbyState());

  useRefreshOnReturn(
    useCallback(() => {
      try {
        syncUserStatsFromDb();
      } catch {
        // Ignore transient sync errors
      }
      setState(readReviewLobbyState());
    }, [])
  );

  const wordDueCount = state.breakdown.dueNowCount;
  const scriptDueCount = state.scriptDueCount;
  const paradigmDueCount = state.paradigmDueCount;
  const learnedCount = countLearnedWords(state.breakdown);
  const planned = resolvePlannedReviewCounts(wordDueCount, scriptDueCount, paradigmDueCount);
  const totalDueCount = wordDueCount + scriptDueCount + paradigmDueCount;
  const earlyRoundSize = Math.min(10, learnedCount);
  const vm = buildReviewLobbyViewModel({
    dueCount: wordDueCount,
    learnedCount,
    isScriptPhasePending: state.isScriptPhasePending,
    scriptDueCount,
    scriptLearnedCount: state.scriptLearnedCount,
    paradigmDueCount,
    paradigmLearnedCount: state.paradigmLearnedCount,
  });
  const heroBody =
    planned.paradigmCount > 0
      ? "Korte ronde met 2 tot 3 vragen per rijtje. Je kunt op elk moment veilig stoppen."
      : planned.wordCount > 0 && planned.scriptCount > 0
        ? "Korte ronde uit je geleerde woorden en geoefende tekens. Je kunt op elk moment veilig stoppen."
        : planned.scriptCount > 0
          ? "Korte ronde uit je geoefende tekens. Je kunt op elk moment veilig stoppen."
          : "Korte ronde van maximaal 10 kaarten uit je geleerde woorden. Je kunt op elk moment veilig stoppen.";

  const startSession = (mode: "due" | "early" | "struggle") =>
    openOnce(() => {
      triggerImpactHaptic("light");
      const silentParam = reviewSilentMode ? "1" : "0";
      router.push({
        pathname: "/review-session",
        params: { mode, silent: silentParam },
      });
    });

  const toggleSilentMode = () => {
    if (
      !updateUserPreferences({
        reviewSilentMode: !useAppStore.getState().reviewSilentMode,
      })
    ) {
      return;
    }
    triggerSelectionHaptic();
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, vm.isEmptyState && styles.scrollContentEmpty]}
        showsVerticalScrollIndicator={false}
      >
        <TabScreenHeader
          title="Oefenen"
          subtitle={vm.headerSubtitle}
          right={
            vm.showSoundToggle ? (
              <Pill
                testID="review-sound-pill"
                label={reviewSilentMode ? "Stil oefenen" : "Geluid aan"}
                tone={reviewSilentMode ? "primary" : "elevated"}
                size="md"
                bordered
                onPress={toggleSilentMode}
                accessibilityRole="switch"
                checked={!reviewSilentMode}
                leadingIcon={
                  reviewSilentMode ? (
                    <VolumeX size={15} color={theme.primaryText} />
                  ) : (
                    <Volume2 size={15} color={theme.textSecondary} />
                  )
                }
              />
            ) : null
          }
        />

        {totalDueCount > 0 ? (
          <ReviewDueHeroCard
            wordDueCount={wordDueCount}
            scriptDueCount={scriptDueCount}
            paradigmDueCount={paradigmDueCount}
            plannedWordCount={planned.wordCount}
            plannedScriptCount={planned.scriptCount}
            plannedParadigmCount={planned.paradigmCount}
            heroBody={heroBody}
            compact={isCompactHeight}
            onStartDue={() => startSession("due")}
          />
        ) : vm.isCaughtUp ? (
          <ReviewCaughtUpCard
            caughtUpBody={preventOrphanWrap(vm.caughtUpBody)}
            learnedCount={learnedCount}
            earlyRoundSize={earlyRoundSize}
            compact={isCompactHeight}
            onStartEarly={() => startSession("early")}
            otherAction={
              state.scriptLearnedCount > 0
                ? {
                    label: "Alfabet oefenen",
                    icon: RotateCcw,
                    onPress: () => router.push("/alphabet/practice"),
                  }
                : {
                    label: "Rijtjes bekijken",
                    icon: BookOpen,
                    onPress: () =>
                      router.push({
                        pathname: "/(tabs)/dictionary",
                        params: { section: "surcofo" },
                      }),
                  }
            }
          />
        ) : (
          <View style={[styles.emptyCenterWrap, isCompactHeight && styles.emptyCenterWrapCompact]}>
            <ReviewEmptyStateCard
              copy={vm.emptyCopy}
              compact={isCompactHeight}
              onGoToLearnPath={() => {
                triggerImpactHaptic("light");
                router.push("/(tabs)/learn");
              }}
            />
          </View>
        )}

        {state.struggleCount > 0 && (
          <NavRowCard
            onPress={() => startSession("struggle")}
            leading={
              <View style={[styles.struggleIcon, { backgroundColor: theme.terracottaSoft }]}>
                <AlertCircle size={18} color={theme.terracottaText} />
              </View>
            }
          >
            <Text style={[styles.struggleTitle, { color: theme.textPrimary }]}>
              Moeilijke woorden ({state.struggleCount})
            </Text>
            <Text style={[styles.struggleSub, { color: theme.textSecondary }]}>
              Gericht oefenen op woorden waar je eerder fouten mee maakte
            </Text>
          </NavRowCard>
        )}

        {!isReadWriteOnly(learningGoal) && (
          <SpeakingQueueBanner
            summary={state.wordSpeakingSummary}
            unitLabelNl="woorden"
            showWhenOnlyUnspoken={false}
            onStartCatchUp={() =>
              router.push({
                pathname: "/lesson/[id]",
                params: { id: "catchup", mode: "speaking" },
              })
            }
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    ...centeredContentStyle,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  scrollContentEmpty: {
    flexGrow: 1,
  },
  emptyCenterWrap: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: 48,
  },
  emptyCenterWrapCompact: {
    paddingBottom: 16,
  },
  struggleIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  struggleTitle: { fontFamily: SURAYT_FONTS.latinBold, fontSize: 15 },
  struggleSub: {
    fontFamily: SURAYT_FONTS.latinRegular,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
});
